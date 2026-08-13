import * as sync_struct from "sipyco/sync_struct";
import * as pyonutils from "sipyco/pyonutils";

import * as connection from "../connection";
import { Datasets, Store } from "./types";

type Listener = (sets: Datasets, mod: sync_struct.Mod) => void;

let listeners: Listener[] = [];

// the notifier replaces this on init; until then readers get an empty database
// instead of having to cope with an absent one
let sets: Datasets = pyonutils.create("dict", [ [] ]) as unknown as Datasets;

export let datasets = (): Datasets => sets;

export let onUpdate = (listener: Listener) => listeners.push(listener);

/*
 * One connection for the whole page: the dataset pane and the applets read the
 * same struct instead of subscribing to the same notifier twice.
 *
 * Connecting again hands out a fresh store, so readers take it from datasets()
 * every time rather than holding on to the reference they once got.
 */
export let connect = () => connection.keep("datasets", onClose => {
    // from() only settles once the init mod arrives, which never happens while
    // the master is unreachable, so the store comes from onReceive instead
    sync_struct.from<Datasets>({
        masterHostname: location.hostname,
        notifierName: "datasets",
        onReceive: (store, mod: sync_struct.Mod) => {
            sets = (store as Store).struct;
            listeners.forEach(listener => listener(sets, mod));
        },
        onClose,
        onError: err => console.error("datasets: Connection error. Is ARTIQ server running?", err),
    });
});
