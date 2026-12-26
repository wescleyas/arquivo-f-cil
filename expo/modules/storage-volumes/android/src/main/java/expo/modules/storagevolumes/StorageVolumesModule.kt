package expo.modules.storagevolumes

import android.content.Context
import android.content.Intent
import android.icu.text.CollationKey
import android.icu.text.Collator
import android.icu.text.RuleBasedCollator
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.media.ThumbnailUtils
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.os.storage.StorageManager
import android.provider.Settings
import android.util.Size
import androidx.core.content.FileProvider
import java.io.BufferedInputStream
import java.io.BufferedOutputStream
import java.io.DataInputStream
import java.io.DataOutputStream
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.io.IOException
import java.io.RandomAccessFile
import java.nio.charset.Charset
import java.security.MessageDigest
import java.text.Normalizer
import java.util.Locale
import java.util.concurrent.Callable
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicInteger
import kotlin.math.abs
import java.util.zip.ZipException
import java.util.zip.ZipFile
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** One item being listed, with its figures and the key its name is ordered by, made only when the order asks for it. */
private class Listed(val file: File, val folder: Boolean, collator: Collator) {
  val size: Long = if (folder) 0L else file.length()
  val modified: Long = file.lastModified()
  val key: CollationKey by lazy { collator.getCollationKey(file.name) }
}

/** A search of the tools that was told to stop: nobody is waiting for its answer. */
private class Stopped : RuntimeException("stopped")

/** A photo being compared with its neighbours: how it looks in 64 bits, its size in pixels and its shape. */
private class Look(val file: File, val time: Long) {
  var hash = 0L
  var pixels = 0L
  var ratio = 0f
  var seen = false
  /** The photo as a board of GRAY by GRAY shades, compared piece by piece with another photo's. */
  var gray: ByteArray? = null
}

/** What an earlier search learned about a file, good for as long as its size and date stay what they were. */
private class Known(val size: Long, val time: Long) {
  @Volatile var sample: String? = null
  @Volatile var whole: String? = null
  /** 0 for a photo not looked at yet, 1 for one that can be compared, 2 for one that cannot. */
  @Volatile var looked = 0
  @Volatile var hash = 0L
  @Volatile var pixels = 0L
  @Volatile var ratio = 0f
  @Volatile var gray: ByteArray? = null
  @Volatile var used = false
}

/** A file that has the size of another one, with what is known about it. */
private class Twin(val file: File, val size: Long, val known: Known)

/** The side of the board of shades two photos are compared on. */
private const val GRAY = 16

/** How much of the beginning, the middle and the end of a file is read before the whole file is. */
private const val SAMPLE = 64L * 1024L

/** How far one piece of two photos may differ, and how far the photos may differ as a whole, in shades of 255. */
private const val PIECE_LIMIT = 12
private const val PHOTO_LIMIT = 5

private const val KNOWN_VERSION = 1

/** What the folder of a trash being emptied is called while its contents are deleted. */
private const val LEAVING = "-apagando-"

// A photo up to this size is drawn from itself; a bigger one gets a small picture this many pixels wide at most.
private const val SMALL_PHOTO = 200L * 1024L
private const val PHOTO_THUMB = 480

/**
 * Tells JS where the phone's own memory sits. It also reports and asks for the "all files" access that lets
 * the app browse that memory by path, turns a path into an address another app may open, lists and measures
 * folders, and reads and extracts zip files without loading them into memory.
 */
class StorageVolumesModule : Module() {
  // Folders are read on threads of their own, away from the single queue the other functions share, so the long
  // measurement of a big folder never holds back the listing of the folder being opened.
  private val quick: ExecutorService = Executors.newFixedThreadPool(4)
  private val slow: ExecutorService = Executors.newFixedThreadPool(2)

  // The long searches of the cleaning tools run one at a time, away from the folders being browsed. Each one
  // carries the number the counter had when it was asked for and gives up once the counter moves on.
  private val tools: ExecutorService = Executors.newSingleThreadExecutor()
  private val scans = AtomicInteger(0)
  @Volatile private var lastProgress = 0L

  // What the search for copies learned last time, kept between searches: a file that did not change is not read again.
  private var known: ConcurrentHashMap<String, Known>? = null

  // A trash being emptied is deleted here, after the screen already has its answer.
  private val erasing: ExecutorService = Executors.newSingleThreadExecutor()

  // The small pictures of photos and videos are made two at a time, the last one asked for first: what is on
  // screen now comes before what was scrolled past.
  private val thumbLock = Any()
  private val thumbWaiting = ArrayDeque<Triple<String, Boolean, Promise>>()
  private var thumbWorkers = 0

  private fun answer(executor: ExecutorService, promise: Promise, work: () -> Any?) {
    executor.execute {
      try {
        promise.resolve(work())
      } catch (error: Throwable) {
        promise.reject("ERR_FOLDER", error.message, error)
      }
    }
  }

  override fun definition() = ModuleDefinition {
    Name("LovableStorageVolumes")

    Function("getSnapshot") {
      snapshot()
    }

    Function("openAllFilesSettings") {
      openAllFilesSettings()
    }

    Function("contentUri") { path: String ->
      contentUri(path)
    }

    Events("onExtractProgress", "onScanProgress")

    AsyncFunction("zipEntries") { path: String ->
      withZip(path) { zip -> zip.entries().toList().map { it.name } }
    }

    AsyncFunction("listFolder") { path: String, hidden: Boolean, order: String, promise: Promise ->
      answer(quick, promise) { listFolder(path, hidden, order) }
    }

    AsyncFunction("folderStats") { path: String, deep: Boolean, hidden: Boolean, promise: Promise ->
      answer(if (deep) slow else quick, promise) { folderStats(path, deep, hidden) }
    }

    AsyncFunction("findFiles") { roots: List<String>, extensions: List<String>, query: String, hidden: Boolean, order: String, limit: Int, skip: String, promise: Promise ->
      answer(quick, promise) { findFiles(roots, extensions, query, hidden, order, limit, skip) }
    }

    AsyncFunction("spaceByKind") { root: String, groups: List<String>, skip: String, promise: Promise ->
      answer(slow, promise) { spaceByKind(root, groups, skip) }
    }

    AsyncFunction("moveToTrash") { trash: String, paths: List<String>, origins: List<String>, now: Double, promise: Promise ->
      answer(quick, promise) { moveToTrash(trash, paths, origins, now.toLong()) }
    }

    AsyncFunction("emptyTrash") { trash: String, promise: Promise ->
      answer(quick, promise) { emptyTrash(trash) }
    }

    AsyncFunction("listTrash") { trash: String, promise: Promise ->
      answer(quick, promise) { listTrash(trash) }
    }

    AsyncFunction("moveItem") { source: String, folder: String, name: String, promise: Promise ->
      answer(quick, promise) { moveItem(source, folder, name) }
    }

    AsyncFunction("removePaths") { paths: List<String>, promise: Promise ->
      answer(quick, promise) { erase(paths.map { File(it) }) }
    }

    AsyncFunction("videoThumb") { path: String, promise: Promise ->
      requestThumb(path, true, promise)
    }

    AsyncFunction("photoThumb") { path: String, promise: Promise ->
      requestThumb(path, false, promise)
    }

    Function("stopScans") {
      scans.incrementAndGet()
    }

    AsyncFunction("findLarge") { root: String, minSize: Double, limit: Int, skip: String, promise: Promise ->
      val scan = scans.get()
      answer(tools, promise) { findLarge(root, minSize.toLong(), limit, skip, scan) }
    }

    AsyncFunction("findDuplicates") { root: String, skip: String, images: List<String>, promise: Promise ->
      val scan = scans.get()
      answer(tools, promise) { findDuplicates(root, skip, images.toHashSet(), scan) }
    }

    AsyncFunction("findLeftovers") { root: String, skip: List<String>, keep: List<String>, endings: List<String>, files: List<String>, folders: List<String>, promise: Promise ->
      val scan = scans.get()
      answer(tools, promise) {
        findLeftovers(root, skip.toHashSet(), keep.toHashSet(), endings.toHashSet(), files.toHashSet(), folders.toHashSet(), scan)
      }
    }

    AsyncFunction("extractZip") { path: String, destination: String, entries: List<String>, strip: Int ->
      extractZip(path, destination, entries, strip)
    }
  }

  /**
   * Everything a folder shows, already in the order it is read on screen: folders first, then names in alphabetical
   * order, ignoring capitals and accents and counting numbers as numbers (Foto 2 before Foto 10). The system's
   * hidden items are left out. One answer for the whole folder, as four lists of the same length.
   */
  private fun listFolder(path: String, hidden: Boolean, order: String): Map<String, Any?> {
    val children = File(path).listFiles() ?: throw IOException("The folder cannot be read")
    val collator = nameCollator()
    val listed = inOrder(
      children.filter { hidden || !it.name.startsWith(".") }.map { Listed(it, it.isDirectory, collator) },
      order
    )
    return mapOf(
      "names" to listed.map { it.file.name },
      "folders" to listed.map { it.folder },
      "sizes" to listed.map { it.size.toDouble() },
      "modified" to listed.map { it.modified.toDouble() }
    )
  }

  /** Compares names as people read them: capitals and accents apart, numbers as numbers. */
  private fun nameCollator(): Collator {
    val collator = Collator.getInstance(Locale("pt", "BR"))
    collator.strength = Collator.PRIMARY
    if (collator is RuleBasedCollator) {
      collator.numericCollation = true
    }
    return collator
  }

  /**
   * Folders first, always by name; then the files by name, or with the newest ("date") or the largest ("size")
   * leading, names settling what is equal.
   */
  private fun inOrder(items: List<Listed>, order: String): List<Listed> {
    val byName = Comparator<Listed> { a, b -> a.key.compareTo(b.key) }
    val files = when (order) {
      "date" -> Comparator<Listed> { a, b -> b.modified.compareTo(a.modified) }.then(byName)
      "size" -> Comparator<Listed> { a, b -> b.size.compareTo(a.size) }.then(byName)
      else -> byName
    }
    return items.sortedWith(Comparator { a, b ->
      if (a.folder != b.folder) {
        if (a.folder) -1 else 1
      } else if (a.folder) {
        byName.compare(a, b)
      } else {
        files.compare(a, b)
      }
    })
  }

  /** A name as a search compares it: no capitals, no accents. */
  private fun plain(text: String): String {
    return Normalizer.normalize(text, Normalizer.Form.NFD).replace(Regex("\\p{M}+"), "").lowercase(Locale.ROOT)
  }

  /**
   * The files under the given folders, however deep: those with one of the endings, those whose name holds the
   * query, or every file when neither is asked. A query also finds folders. Folders that do not exist or cannot be
   * read are passed over, and so is the folder named `skip`. At most `limit` items come back, in the given order.
   */
  private fun findFiles(
    roots: List<String>,
    extensions: List<String>,
    query: String,
    hidden: Boolean,
    order: String,
    limit: Int,
    skip: String
  ): Map<String, Any?> {
    val wanted = extensions.toHashSet()
    val needle = plain(query.trim())
    val collator = nameCollator()
    val found = ArrayList<Listed>()
    val pending = ArrayDeque<File>()
    val seen = HashSet<String>()
    for (root in roots) {
      val folder = File(root)
      if (folder.isDirectory && seen.add(folder.path)) {
        pending.add(folder)
      }
    }
    while (pending.isNotEmpty()) {
      val children = pending.removeLast().listFiles() ?: continue
      for (child in children) {
        val name = child.name
        if (name == skip || (!hidden && name.startsWith("."))) {
          continue
        }
        val folder = child.isDirectory
        if (folder) {
          pending.add(child)
          if (needle.isEmpty() || wanted.isNotEmpty()) {
            continue
          }
        }
        if (wanted.isNotEmpty() && !wanted.contains(name.substringAfterLast('.', "").lowercase(Locale.ROOT))) {
          continue
        }
        if (needle.isNotEmpty() && !plain(name).contains(needle)) {
          continue
        }
        found.add(Listed(child, folder, collator))
      }
    }
    val listed = inOrder(found, order).take(limit)
    return mapOf(
      "paths" to listed.map { it.file.path },
      "folders" to listed.map { it.folder },
      "sizes" to listed.map { it.size.toDouble() },
      "modified" to listed.map { it.modified.toDouble() }
    )
  }

  /**
   * The bytes and the number of files of each group of endings (each group written as "jpg,png,…"), over the
   * whole folder. The system's hidden items and the folder named `skip` are left out, as they are in the lists.
   */
  private fun spaceByKind(root: String, groups: List<String>, skip: String): Map<String, Any?> {
    val groupOf = HashMap<String, Int>()
    groups.forEachIndexed { index, group -> group.split(',').forEach { groupOf[it] = index } }
    val sizes = LongArray(groups.size)
    val counts = IntArray(groups.size)
    val pending = ArrayDeque<File>()
    pending.add(File(root))
    while (pending.isNotEmpty()) {
      val children = pending.removeLast().listFiles() ?: continue
      for (child in children) {
        val name = child.name
        if (name == skip || name.startsWith(".")) {
          continue
        }
        if (child.isDirectory) {
          pending.add(child)
          continue
        }
        val group = groupOf[name.substringAfterLast('.', "").lowercase(Locale.ROOT)] ?: continue
        sizes[group] += child.length()
        counts[group] += 1
      }
    }
    return mapOf("sizes" to sizes.map { it.toDouble() }, "counts" to counts.toList())
  }

  /**
   * How many items a folder shows when opened and, when `deep`, the bytes of everything inside it, however deep.
   * The system's hidden items are counted as items only when they are being shown, but their size is always part of the folder's.
   */
  private fun folderStats(path: String, deep: Boolean, hidden: Boolean): Map<String, Any?> {
    val children = File(path).listFiles() ?: throw IOException("The folder cannot be read")
    val items = children.count { hidden || !it.name.startsWith(".") }
    if (!deep) {
      return mapOf("items" to items, "size" to null)
    }
    var size = 0L
    val pending = ArrayDeque<File>()
    pending.addAll(children)
    while (pending.isNotEmpty()) {
      val file = pending.removeLast()
      if (file.isDirectory) {
        file.listFiles()?.let { pending.addAll(it) }
      } else {
        size += file.length()
      }
    }
    return mapOf("items" to items, "size" to size.toDouble())
  }

  /**
   * Puts an item in a new place: at once when the place is on the same memory, otherwise by copying it and then
   * removing the original. Nothing is ever written over, and a failure leaves no half copy behind.
   */
  private fun relocate(source: File, target: File) {
    if (target.exists()) {
      throw IOException("The destination already exists")
    }
    if (source.renameTo(target)) {
      return
    }
    try {
      source.copyRecursively(target, overwrite = false)
    } catch (error: Exception) {
      target.deleteRecursively()
      throw error
    }
    if (!source.deleteRecursively()) {
      target.deleteRecursively()
      throw IOException("The item cannot be taken from its place")
    }
  }

  /**
   * Moves each item into a folder of its own inside the trash, beside a note of where it came from. Answers the
   * name each one is kept under, in the same order, empty for an item that could not be moved.
   */
  private fun moveToTrash(trash: String, paths: List<String>, origins: List<String>, now: Long): List<String> {
    val bin = File(trash)
    if (!bin.isDirectory && !bin.mkdirs()) {
      throw IOException("The trash cannot be created")
    }
    var number = 1
    return paths.mapIndexed { index, path ->
      try {
        val source = File(path)
        if (!source.exists()) {
          throw IOException("The item is gone")
        }
        var id: String
        var slot: File
        var note: File
        do {
          id = if (number == 1) "$now" else "$now-$number"
          number += 1
          slot = File(bin, id)
          note = File(bin, "$id.origem")
        } while (slot.exists() || note.exists())
        if (!slot.mkdirs()) {
          throw IOException("The trash cannot be written")
        }
        try {
          note.writeText(origins.getOrElse(index) { "" })
          relocate(source, File(slot, source.name))
        } catch (error: Exception) {
          slot.deleteRecursively()
          note.delete()
          throw error
        }
        id
      } catch (error: Exception) {
        ""
      }
    }
  }

  /** What waits in the trash: the name each item is kept under, where it sits now and where it came from. */
  private fun listTrash(trash: String): Map<String, Any?> {
    val bin = File(trash)
    finishEmptying(bin, emptyList())
    val ids = ArrayList<String>()
    val paths = ArrayList<String>()
    val folders = ArrayList<Boolean>()
    val origins = ArrayList<String>()
    for (slot in bin.listFiles() ?: emptyArray()) {
      if (!slot.isDirectory) {
        continue
      }
      val item = slot.listFiles()?.firstOrNull() ?: continue
      val note = File(bin, slot.name + ".origem")
      ids.add(slot.name)
      paths.add(item.path)
      folders.add(item.isDirectory)
      origins.add(
        try {
          if (note.isFile) note.readText().trim() else ""
        } catch (error: Exception) {
          ""
        }
      )
    }
    return mapOf("ids" to ids, "paths" to paths, "folders" to folders, "origins" to origins)
  }

  /**
   * Deletes items for good, several at a time: what is inside each folder goes on threads of its own, so a
   * trash full of items does not wait for one after the other. Answers how many of the items went.
   */
  private fun erase(items: List<File>): Int {
    val parts = items.flatMap { if (it.isDirectory) it.listFiles()?.toList() ?: emptyList() else emptyList() }
    if (parts.size > 1) {
      val pool = Executors.newFixedThreadPool(4)
      try {
        pool.invokeAll(parts.map { part -> Callable { part.deleteRecursively() } })
      } finally {
        pool.shutdownNow()
      }
    }
    return items.count { it.deleteRecursively() }
  }

  /** Deletes, away from the screen, the given folders and whatever an emptying that was cut short left behind. */
  private fun finishEmptying(bin: File, more: List<File>) {
    val left = bin.parentFile?.listFiles { file -> file.name.startsWith(bin.name + LEAVING) }?.toList() ?: emptyList()
    val all = (more + left).distinctBy { it.path }
    if (all.isEmpty()) {
      return
    }
    erasing.execute {
      try {
        erase(all)
      } catch (error: Throwable) {
        // What could not be deleted now goes the next time the trash is opened.
      }
    }
  }

  /**
   * Empties the trash at once: its folder is taken out of the way under another name, which takes no time
   * however much it holds, and its contents are deleted after the answer is given.
   */
  private fun emptyTrash(trash: String): Boolean {
    val bin = File(trash)
    if (!bin.exists()) {
      finishEmptying(bin, emptyList())
      return true
    }
    val aside = File(bin.parentFile, bin.name + LEAVING + System.currentTimeMillis())
    if (bin.renameTo(aside)) {
      finishEmptying(bin, listOf(aside))
      return true
    }
    erase(listOf(bin))
    return !bin.exists()
  }

  /**
   * Moves an item into a folder, making the folder when it is gone. When the name is taken there the item
   * arrives as "name (2)". Answers where it sits now.
   */
  private fun moveItem(source: String, folder: String, name: String): String {
    val from = File(source)
    if (!from.exists()) {
      throw IOException("The item is gone")
    }
    val into = File(folder)
    if (!into.isDirectory && !into.mkdirs()) {
      throw IOException("The folder cannot be created")
    }
    var target = File(into, name)
    var number = 2
    while (target.exists()) {
      target = File(into, "$name ($number)")
      number += 1
    }
    relocate(from, target)
    return target.path
  }

  private fun requestThumb(path: String, video: Boolean, promise: Promise) {
    var dropped: Promise? = null
    var start = false
    synchronized(thumbLock) {
      thumbWaiting.addLast(Triple(path, video, promise))
      // What was asked for long ago and never reached is let go: its row asks again if it is still on screen.
      if (thumbWaiting.size > 120) {
        dropped = thumbWaiting.removeFirst().third
      }
      if (thumbWorkers < 2) {
        thumbWorkers += 1
        start = true
      }
    }
    dropped?.resolve(null)
    if (start) {
      Thread { drainThumbs() }.start()
    }
  }

  private fun drainThumbs() {
    while (true) {
      var next: Triple<String, Boolean, Promise>? = null
      synchronized(thumbLock) {
        next = thumbWaiting.removeLastOrNull()
        if (next == null) {
          thumbWorkers -= 1
        }
      }
      val job = next ?: return
      try {
        job.third.resolve(smallPicture(job.first, job.second))
      } catch (error: Throwable) {
        job.third.resolve(null)
      }
    }
  }

  /**
   * The address of a small picture of a photo or a video, made once and kept in the app's own cache, so a folder
   * full of them is drawn from small files instead of opening every photo and video again. A photo that is
   * already small is its own picture. Null when no picture can be made.
   */
  private fun smallPicture(path: String, video: Boolean): String? {
    val context = appContext.reactContext ?: return null
    val file = File(path)
    if (!video && file.length() <= SMALL_PHOTO) {
      return Uri.fromFile(file).toString()
    }
    val folder = File(context.cacheDir, "miniaturas")
    folder.mkdirs()
    val name = hex(MessageDigest.getInstance("SHA-1").digest("$path|${file.length()}|${file.lastModified()}".toByteArray())) + ".jpg"
    val kept = File(folder, name)
    if (kept.length() > 0) {
      return Uri.fromFile(kept).toString()
    }
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
      return null
    }
    val picture = if (video) {
      ThumbnailUtils.createVideoThumbnail(file, Size(320, 320), null)
    } else {
      ThumbnailUtils.createImageThumbnail(file, Size(PHOTO_THUMB, PHOTO_THUMB), null)
    }
    val draft = File(folder, "$name.parte")
    try {
      FileOutputStream(draft).use { picture.compress(Bitmap.CompressFormat.JPEG, 80, it) }
    } finally {
      picture.recycle()
    }
    if (!draft.renameTo(kept)) {
      draft.delete()
      return null
    }
    return Uri.fromFile(kept).toString()
  }

  private fun hex(bytes: ByteArray): String {
    val text = StringBuilder(bytes.size * 2)
    for (byte in bytes) {
      val value = byte.toInt() and 0xFF
      text.append("0123456789abcdef"[value shr 4]).append("0123456789abcdef"[value and 0x0F])
    }
    return text.toString()
  }

  private fun live(scan: Int) {
    if (scans.get() != scan) {
      throw Stopped()
    }
  }

  /** Tells the screen how far a search of the tools is, a few times a second at most. */
  private fun progress(scan: Int, step: String, done: Int, total: Int) {
    val now = System.currentTimeMillis()
    if (scans.get() != scan || (now - lastProgress < 200 && done < total)) {
      return
    }
    lastProgress = now
    sendEvent("onScanProgress", mapOf("step" to step, "done" to done, "total" to total))
  }

  /** The bytes of everything inside a folder, however deep. */
  private fun deepSize(folder: File): Long {
    var size = 0L
    val pending = ArrayDeque<File>()
    pending.add(folder)
    while (pending.isNotEmpty()) {
      val children = pending.removeLast().listFiles() ?: continue
      for (child in children) {
        if (child.isDirectory) pending.add(child) else size += child.length()
      }
    }
    return size
  }

  /** The largest files of the memory that take at least `minSize` bytes, the largest first. */
  private fun findLarge(root: String, minSize: Long, limit: Int, skip: String, scan: Int): Map<String, Any?> {
    val found = ArrayList<Pair<File, Long>>()
    val pending = ArrayDeque<File>()
    pending.add(File(root))
    while (pending.isNotEmpty()) {
      live(scan)
      val children = pending.removeLast().listFiles() ?: continue
      for (child in children) {
        val name = child.name
        if (name == skip || name.startsWith(".")) {
          continue
        }
        if (child.isDirectory) {
          pending.add(child)
        } else {
          val size = child.length()
          if (size >= minSize) {
            found.add(Pair(child, size))
          }
        }
      }
    }
    val listed = found.sortedByDescending { it.second }.take(limit)
    return mapOf(
      "paths" to listed.map { it.first.path },
      "folders" to listed.map { false },
      "sizes" to listed.map { it.second.toDouble() },
      "modified" to listed.map { it.first.lastModified().toDouble() }
    )
  }

  /** The SHA-256 of a file's first `limit` bytes; null when the file cannot be read. */
  private fun digest(file: File, limit: Long, scan: Int): String? {
    return try {
      val sha = MessageDigest.getInstance("SHA-256")
      val buffer = ByteArray(1024 * 1024)
      var left = limit
      var rounds = 0
      FileInputStream(file).use { input ->
        while (left > 0) {
          val read = input.read(buffer, 0, minOf(buffer.size.toLong(), left).toInt())
          if (read < 0) break
          sha.update(buffer, 0, read)
          left -= read
          rounds += 1
          if (rounds % 8 == 0) live(scan)
        }
      }
      hex(sha.digest())
    } catch (error: IOException) {
      null
    }
  }

  private fun copyGroup(similar: Boolean, files: List<File>, pixels: List<Long>?): Map<String, Any?> {
    return mapOf(
      "similar" to similar,
      "paths" to files.map { it.path },
      "sizes" to files.map { it.length().toDouble() },
      "modified" to files.map { it.lastModified().toDouble() },
      "pixels" to files.indices.map { (pixels?.get(it) ?: 0L).toDouble() }
    )
  }

  /** The SHA-256 of a file's beginning, middle and end, or of all of it when it is no longer than that. */
  private fun sample(file: File, size: Long): String? {
    return try {
      val sha = MessageDigest.getInstance("SHA-256")
      val buffer = ByteArray(SAMPLE.toInt())
      RandomAccessFile(file, "r").use { input ->
        if (size <= SAMPLE * 3) {
          while (true) {
            val read = input.read(buffer)
            if (read < 0) break
            sha.update(buffer, 0, read)
          }
        } else {
          for (start in longArrayOf(0L, (size - SAMPLE) / 2, size - SAMPLE)) {
            input.seek(start)
            input.readFully(buffer)
            sha.update(buffer)
          }
        }
      }
      hex(sha.digest())
    } catch (error: IOException) {
      null
    }
  }

  private fun knownFile(): File? {
    val context = appContext.reactContext ?: return null
    return File(context.cacheDir, "copias-conhecidas.bin")
  }

  /** What earlier searches learned, read once from where it is kept; nothing when it cannot be read. */
  private fun loadKnown(): ConcurrentHashMap<String, Known> {
    known?.let { return it }
    val map = ConcurrentHashMap<String, Known>()
    try {
      val file = knownFile()
      if (file != null && file.isFile) {
        DataInputStream(BufferedInputStream(FileInputStream(file), 1 shl 16)).use { input ->
          if (input.readInt() == KNOWN_VERSION) {
            repeat(input.readInt()) {
              val path = input.readUTF()
              val item = Known(input.readLong(), input.readLong())
              item.sample = input.readUTF().ifEmpty { null }
              item.whole = input.readUTF().ifEmpty { null }
              item.looked = input.readByte().toInt()
              if (item.looked == 1) {
                item.hash = input.readLong()
                item.pixels = input.readLong()
                item.ratio = input.readFloat()
                val gray = ByteArray(GRAY * GRAY)
                input.readFully(gray)
                item.gray = gray
              }
              map[path] = item
            }
          }
        }
      }
    } catch (error: Exception) {
      map.clear()
    }
    known = map
    return map
  }

  /** Keeps what this search used for the next one, and lets go of the files that are no longer there. */
  private fun saveKnown(map: ConcurrentHashMap<String, Known>) {
    try {
      map.entries.removeIf { !it.value.used || it.key.length > 4000 }
      val file = knownFile() ?: return
      val draft = File(file.path + ".parte")
      val kept = map.entries.toList()
      DataOutputStream(BufferedOutputStream(FileOutputStream(draft), 1 shl 16)).use { output ->
        output.writeInt(KNOWN_VERSION)
        output.writeInt(kept.size)
        for ((path, item) in kept) {
          val gray = item.gray
          val looked = if (item.looked == 1 && (gray == null || gray.size != GRAY * GRAY)) 0 else item.looked
          output.writeUTF(path)
          output.writeLong(item.size)
          output.writeLong(item.time)
          output.writeUTF(item.sample ?: "")
          output.writeUTF(item.whole ?: "")
          output.writeByte(looked)
          if (looked == 1 && gray != null) {
            output.writeLong(item.hash)
            output.writeLong(item.pixels)
            output.writeFloat(item.ratio)
            output.write(gray)
          }
        }
      }
      if (!draft.renameTo(file)) {
        draft.delete()
      }
    } catch (error: Exception) {
      // The next search simply reads the files again.
    }
  }

  private fun knownOf(map: ConcurrentHashMap<String, Known>, file: File, size: Long, time: Long): Known {
    val kept = map[file.path]
    val item = if (kept != null && kept.size == size && kept.time == time) kept else Known(size, time).also { map[file.path] = it }
    item.used = true
    return item
  }

  /** Does the same work on many items at once, on a few threads, telling the screen how far it is. */
  private fun <T> together(threads: Int, scan: Int, step: String, items: List<T>, work: (T) -> Unit) {
    if (items.isEmpty()) {
      return
    }
    val pool = Executors.newFixedThreadPool(threads)
    try {
      val done = AtomicInteger(0)
      pool.invokeAll(
        items.map { item ->
          Callable {
            if (scans.get() == scan) {
              try {
                work(item)
              } catch (error: Stopped) {
                // The search was told to stop: the caller notices right after.
              }
            }
            progress(scan, step, done.incrementAndGet(), items.size)
          }
        }
      )
    } finally {
      pool.shutdownNow()
    }
    live(scan)
  }

  /**
   * Looks at a photo small enough to compare. Each of 64 bits says whether a point is brighter than the one to
   * its right, and a board of GRAY by GRAY shades keeps where the light and the dark are. The small picture a
   * camera stores inside the photo is used when there is one, which spares opening the photo itself. Photos
   * with almost nothing in them are left out, since they would all look alike.
   */
  private fun look(file: File, known: Known) {
    try {
      val path = file.path
      val bounds = BitmapFactory.Options()
      bounds.inJustDecodeBounds = true
      BitmapFactory.decodeFile(path, bounds)
      val width = bounds.outWidth
      val height = bounds.outHeight
      if (width <= 0 || height <= 0) {
        known.looked = 2
        return
      }
      var decoded: Bitmap? = null
      val ending = file.name.substringAfterLast('.', "").lowercase(Locale.ROOT)
      if (ending == "jpg" || ending == "jpeg") {
        try {
          val inside = android.media.ExifInterface(path).thumbnail
          if (inside != null) {
            val small = BitmapFactory.decodeByteArray(inside, 0, inside.size)
            // A stored picture of another shape was cut or padded by the camera: the photo itself is read.
            if (small != null && small.width >= 64 && small.height >= 64 &&
              abs(small.width.toFloat() / small.height.toFloat() - width.toFloat() / height.toFloat()) <= 0.02f
            ) {
              decoded = small
            } else {
              small?.recycle()
            }
          }
        } catch (error: Throwable) {
          decoded = null
        }
      }
      if (decoded == null) {
        val options = BitmapFactory.Options()
        var sample = 1
        while (minOf(width, height) / (sample * 2) >= 64) {
          sample *= 2
        }
        options.inSampleSize = sample
        options.inPreferredConfig = Bitmap.Config.RGB_565
        decoded = BitmapFactory.decodeFile(path, options)
      }
      if (decoded == null) {
        known.looked = 2
        return
      }
      val small = Bitmap.createScaledBitmap(decoded, 9, 8, true)
      var hash = 0L
      for (y in 0 until 8) {
        var left = gray(small.getPixel(0, y))
        for (x in 1 until 9) {
          val right = gray(small.getPixel(x, y))
          hash = (hash shl 1) or (if (left > right) 1L else 0L)
          left = right
        }
      }
      val board = Bitmap.createScaledBitmap(decoded, GRAY, GRAY, true)
      val points = IntArray(GRAY * GRAY)
      board.getPixels(points, 0, GRAY, 0, 0, GRAY, GRAY)
      val shades = ByteArray(GRAY * GRAY) { gray(points[it]).toByte() }
      if (small !== decoded) {
        small.recycle()
      }
      if (board !== decoded) {
        board.recycle()
      }
      decoded.recycle()
      val detail = java.lang.Long.bitCount(hash)
      if (detail < 6 || detail > 58) {
        known.looked = 2
        return
      }
      known.hash = hash
      known.pixels = width.toLong() * height.toLong()
      known.ratio = width.toFloat() / height.toFloat()
      known.gray = shades
      known.looked = 1
    } catch (error: Throwable) {
      // A photo that cannot be read, or is too big to open, is simply not compared.
    }
  }

  private fun gray(color: Int): Int {
    return (((color shr 16) and 0xFF) * 299 + ((color shr 8) and 0xFF) * 587 + (color and 0xFF) * 114) / 1000
  }

  /**
   * Whether two photos show the same thing the same way. They must have the same shape and the same pattern of
   * light, and then no piece of one may differ from the same piece of the other: a person who moved, changed
   * pose or left changes a piece of the photo, and the two are no longer taken for the same. A photo that is
   * only a little lighter or darker than the other still counts.
   */
  private fun alike(first: Look, second: Look): Boolean {
    if (abs(first.ratio - second.ratio) > 0.02f || java.lang.Long.bitCount(first.hash xor second.hash) > 5) {
      return false
    }
    val one = first.gray ?: return false
    val other = second.gray ?: return false
    var light = 0
    for (index in 0 until GRAY * GRAY) {
      light += (one[index].toInt() and 0xFF) - (other[index].toInt() and 0xFF)
    }
    val shift = light / (GRAY * GRAY)
    var whole = 0
    for (row in 0 until GRAY step 2) {
      for (column in 0 until GRAY step 2) {
        var piece = 0
        for (index in intArrayOf(row * GRAY + column, row * GRAY + column + 1, (row + 1) * GRAY + column, (row + 1) * GRAY + column + 1)) {
          piece += abs((one[index].toInt() and 0xFF) - (other[index].toInt() and 0xFF) - shift)
        }
        if (piece > PIECE_LIMIT * 4) {
          return false
        }
        whole += piece
      }
    }
    return whole <= PHOTO_LIMIT * GRAY * GRAY
  }

  /**
   * The files of the memory that exist more than once. Exact copies are told by content: files of the same size
   * are compared by the SHA-256 of their beginning, middle and end, and the ones still equal by that of the whole
   * file, several files at a time. Photos that look alike are told among the photos of one folder taken within
   * minutes of each other, such as bursts and repeated screenshots. What is learned about a file is kept, so the
   * next search reads only what is new or changed.
   */
  private fun findDuplicates(root: String, skip: String, images: Set<String>, scan: Int): Map<String, Any?> {
    val map = loadKnown()
    for (item in map.values) {
      item.used = false
    }
    val bySize = HashMap<Long, ArrayList<File>>()
    val photos = ArrayList<File>()
    val pending = ArrayDeque<File>()
    pending.add(File(root))
    var read = 0
    while (pending.isNotEmpty()) {
      live(scan)
      val children = pending.removeLast().listFiles() ?: continue
      for (child in children) {
        val name = child.name
        if (name == skip || name.startsWith(".")) {
          continue
        }
        if (child.isDirectory) {
          pending.add(child)
          continue
        }
        val size = child.length()
        if (size <= 0) {
          continue
        }
        bySize.getOrPut(size) { ArrayList() }.add(child)
        if (images.contains(name.substringAfterLast('.', "").lowercase(Locale.ROOT))) {
          photos.add(child)
        }
        read += 1
      }
      progress(scan, "files", read, 0)
    }

    val cores = Runtime.getRuntime().availableProcessors()
    val groups = ArrayList<Map<String, Any?>>()
    val copies = HashSet<String>()
    val twins = bySize.entries.filter { it.value.size > 1 }.map { entry ->
      entry.value.map { Twin(it, entry.key, knownOf(map, it, entry.key, it.lastModified())) }
    }
    live(scan)
    together(4, scan, "copies", twins.flatten().filter { it.known.sample == null }) { twin ->
      val start = sample(twin.file, twin.size)
      twin.known.sample = start
      if (twin.size <= SAMPLE * 3) {
        twin.known.whole = start
      }
    }
    // Only files equal in size and in their three pieces are read from end to end, the largest last.
    val sameStart = twins.flatMap { files ->
      files.filter { it.known.sample != null }.groupBy { it.known.sample }.values.filter { it.size > 1 }
    }
    together(3, scan, "verify", sameStart.flatten().filter { it.known.whole == null }.sortedBy { it.size }) { twin ->
      twin.known.whole = digest(twin.file, Long.MAX_VALUE, scan)
    }
    for (alike in sameStart) {
      for (equal in alike.filter { it.known.whole != null }.groupBy { it.known.whole }.values) {
        if (equal.size < 2) {
          continue
        }
        groups.add(copyGroup(false, equal.map { it.file }, null))
        equal.forEach { copies.add(it.file.path) }
      }
    }

    // Photos that are not copies of anything, beside another photo of the same folder taken within minutes.
    val window = 5L * 60L * 1000L
    val folders = ArrayList<List<Look>>()
    val toSee = ArrayList<Pair<Look, Known>>()
    for (files in photos.filter { !copies.contains(it.path) }.groupBy { it.parent ?: "" }.values) {
      if (files.size < 2) {
        continue
      }
      val inTime = files.map { Look(it, it.lastModified()) }.sortedBy { it.time }
      val near = inTime.filterIndexed { index, item ->
        (index > 0 && item.time - inTime[index - 1].time <= window) ||
          (index < inTime.size - 1 && inTime[index + 1].time - item.time <= window)
      }
      if (near.size > 1) {
        folders.add(near)
        near.forEach { toSee.add(Pair(it, knownOf(map, it.file, it.file.length(), it.time))) }
      }
    }
    live(scan)
    together(cores.coerceIn(2, 6), scan, "photos", toSee.filter { it.second.looked == 0 }) { (item, facts) ->
      look(item.file, facts)
    }
    for ((item, facts) in toSee) {
      if (facts.looked == 1) {
        item.hash = facts.hash
        item.pixels = facts.pixels
        item.ratio = facts.ratio
        item.gray = facts.gray
        item.seen = true
      }
    }
    saveKnown(map)
    live(scan)
    for (near in folders) {
      // Each photo joins the first photo it looks like, never a chain of photos that drift away from it.
      val clusters = ArrayList<ArrayList<Look>>()
      for (item in near) {
        if (!item.seen) {
          continue
        }
        var home: ArrayList<Look>? = null
        for (position in clusters.indices.reversed()) {
          val cluster = clusters[position]
          if (item.time - cluster[0].time > window) {
            break
          }
          if (alike(cluster[0], item)) {
            home = cluster
            break
          }
        }
        if (home == null) {
          clusters.add(arrayListOf(item))
        } else {
          home.add(item)
        }
      }
      for (cluster in clusters) {
        if (cluster.size > 1) {
          groups.add(copyGroup(true, cluster.map { it.file }, cluster.map { it.pixels }))
        }
      }
    }
    return mapOf("groups" to groups)
  }

  /**
   * What is left over in the memory: folders with no file in them, however deep ("empty"), and the temporary
   * files and folders programs leave behind ("temp"), told by the endings and names given. The top folders named
   * in `skip` are not entered, and the phone's own folders named in `keep` are never taken for empty.
   */
  private fun findLeftovers(
    root: String,
    skip: Set<String>,
    keep: Set<String>,
    endings: Set<String>,
    files: Set<String>,
    folders: Set<String>,
    scan: Int
  ): Map<String, Any?> {
    val paths = ArrayList<String>()
    val kinds = ArrayList<String>()
    val areFolders = ArrayList<Boolean>()
    val sizes = ArrayList<Double>()
    fun add(file: File, kind: String, folder: Boolean, size: Long) {
      paths.add(file.path)
      kinds.add(kind)
      areFolders.add(folder)
      sizes.add(size.toDouble())
    }
    // Answers whether the folder holds no file at all; its bare folders are told only when it is not bare itself.
    fun visit(folder: File, depth: Int): Boolean {
      live(scan)
      val children = folder.listFiles() ?: return false
      var bare = true
      val bareInside = ArrayList<File>()
      for (child in children) {
        val name = child.name
        val lower = name.lowercase(Locale.ROOT)
        if (!child.isDirectory) {
          bare = false
          if (files.contains(lower) || endings.contains(lower.substringAfterLast('.', ""))) {
            add(child, "temp", false, child.length())
          }
          continue
        }
        if (depth == 0 && skip.contains(name)) {
          bare = false
        } else if (folders.contains(lower)) {
          bare = false
          add(child, "temp", true, deepSize(child))
        } else if (depth < 40 && visit(child, depth + 1)) {
          if (depth > 0 || !keep.contains(lower)) {
            bareInside.add(child)
          }
        } else {
          bare = false
        }
      }
      if (bare && depth > 0) {
        return true
      }
      for (child in bareInside) {
        add(child, "empty", true, 0L)
      }
      return false
    }
    visit(File(root), 0)
    return mapOf("paths" to paths, "kinds" to kinds, "folders" to areFolders, "sizes" to sizes)
  }

  /** Opens a zip whose names are UTF-8, or, failing that, written the way old programs wrote them. */
  private fun <T> withZip(path: String, block: (ZipFile) -> T): T {
    val file = File(path)
    try {
      return ZipFile(file, Charsets.UTF_8).use(block)
    } catch (error: IllegalArgumentException) {
      // A name that is not UTF-8: read again below.
    } catch (error: ZipException) {
      // Some Android versions report such a name this way.
    }
    val legacy = if (Charset.isSupported("IBM437")) Charset.forName("IBM437") else Charsets.ISO_8859_1
    return ZipFile(file, legacy).use(block)
  }

  /**
   * Writes the named entries into a new folder, each without its first `strip` characters. The folder must not
   * exist, nothing is written outside it, and a failure leaves no half-extracted folder behind.
   */
  private fun extractZip(path: String, destination: String, entries: List<String>, strip: Int): Int {
    val target = File(destination)
    if (target.exists()) {
      throw IOException("The destination already exists")
    }
    try {
      return withZip(path) { zip ->
        val wanted = entries.toHashSet()
        // Every name is read before anything is written, so a zip with unreadable names fails with nothing done.
        val chosen = zip.entries().toList().filter { wanted.contains(it.name) }
        if (!target.mkdirs() && !target.isDirectory) {
          throw IOException("The destination cannot be created")
        }
        val root = target.canonicalPath + File.separator
        val buffer = ByteArray(64 * 1024)
        var done = 0
        for (entry in chosen) {
          done += 1
          val relative = entry.name.replace('\\', '/').drop(strip).trim('/')
          if (relative.isEmpty()) {
            continue
          }
          val output = File(target, relative)
          if (!output.canonicalPath.startsWith(root)) {
            continue
          }
          if (entry.isDirectory) {
            output.mkdirs()
          } else {
            output.parentFile?.mkdirs()
            zip.getInputStream(entry).use { input ->
              FileOutputStream(output).use { stream ->
                while (true) {
                  val read = input.read(buffer)
                  if (read < 0) break
                  stream.write(buffer, 0, read)
                }
              }
            }
            if (entry.time > 0) {
              output.setLastModified(entry.time)
            }
          }
          if (done % 20 == 0 || done == chosen.size) {
            sendEvent("onExtractProgress", mapOf("done" to done, "total" to chosen.size))
          }
        }
        chosen.size
      }
    } catch (error: Exception) {
      target.deleteRecursively()
      throw error
    }
  }

  private fun snapshot(): Map<String, Any?> {
    val volumes = mutableListOf<Map<String, Any?>>()
    val context = appContext.reactContext

    if (context != null) {
      try {
        val storageManager = context.getSystemService(Context.STORAGE_SERVICE) as? StorageManager
        val storageVolumes = storageManager?.storageVolumes ?: emptyList()
        for (volume in storageVolumes) {
          if (!volume.isPrimary) {
            continue
          }
          volumes.add(
            mapOf(
              "id" to (volume.uuid ?: "primary"),
              "name" to (volume.getDescription(context) ?: ""),
              "primary" to true,
              "path" to volumePath(volume)
            )
          )
        }
      } catch (error: Exception) {
        // The list stays empty and the app says the folders cannot be shown.
      }
    }

    return mapOf(
      "volumes" to volumes,
      "access" to access()
    )
  }

  private fun volumePath(volume: android.os.storage.StorageVolume): String? {
    return try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) volume.directory?.absolutePath else null
    } catch (error: Exception) {
      null
    }
  }

  /** "granted", "needed", or "unavailable" on Android 10 and older, where this access does not exist. */
  private fun access(): String {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) {
      return "unavailable"
    }
    return try {
      if (Environment.isExternalStorageManager()) "granted" else "needed"
    } catch (error: Exception) {
      "unavailable"
    }
  }

  private fun openAllFilesSettings(): Boolean {
    val context = appContext.reactContext ?: return false
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) {
      return false
    }
    try {
      val intent = Intent(
        Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION,
        Uri.parse("package:" + context.packageName)
      )
      intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      context.startActivity(intent)
      return true
    } catch (error: Exception) {
      // Some phones only have the list of all apps.
    }
    return try {
      val intent = Intent(Settings.ACTION_MANAGE_ALL_FILES_ACCESS_PERMISSION)
      intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      context.startActivity(intent)
      true
    } catch (error: Exception) {
      false
    }
  }

  private fun contentUri(path: String): String? {
    val context = appContext.reactContext ?: return null
    return try {
      FileProvider.getUriForFile(context, context.packageName + ".StorageVolumesFileProvider", File(path)).toString()
    } catch (error: Exception) {
      null
    }
  }
}
