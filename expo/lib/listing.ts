// How folders are listed, one choice for the whole app and kept between visits: the order of the files and
// whether the system's hidden items show.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useSyncExternalStore } from "react";

import { plainListing, type Listing, type Order } from "./files";

const STORE_KEY = "arquivo-facil/listagem";
let listing: Listing = plainListing;
let loaded = false;
const listeners = new Set<() => void>();

function publish(next: Listing, keep = true) {
  listing = next;
  for (const listener of listeners) listener();
  if (!keep) return;
  AsyncStorage.setItem(STORE_KEY, JSON.stringify(next)).catch(() => {
    // The choice still holds until the app closes.
  });
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const orderNames: Record<Order, string> = { name: "nome", date: "data", size: "tamanho" };

export const setOrder = (order: Order) => publish({ ...listing, order });
export const toggleHidden = () => publish({ ...listing, hidden: !listing.hidden });

export function useListing(): Listing {
  useEffect(() => {
    if (loaded) return;
    loaded = true;
    AsyncStorage.getItem(STORE_KEY)
      .then((saved) => {
        const stored = saved ? (JSON.parse(saved) as Partial<Listing>) : null;
        if (!stored) return;
        const order = stored.order === "date" || stored.order === "size" ? stored.order : "name";
        publish({ order, hidden: stored.hidden === true }, false);
      })
      .catch(() => {
        // The plain listing stays.
      });
  }, []);
  return useSyncExternalStore(subscribe, () => listing, () => plainListing);
}
