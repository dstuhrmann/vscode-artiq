import { Dict } from "sipyco/pyon";
import { Store as SyncStructStore } from "sipyco/sync_struct";

export type Keypath = string;
// ARTIQ stores only the metadata a dataset was actually set with
export type Metadata = { unit?: string, scale?: number, precision?: number };
export type Dataset = [ persist: boolean, value: any, metadata: Metadata ];
export type Datasets = Dict<Keypath, Dataset>;
export type Store = SyncStructStore & { struct: Datasets };