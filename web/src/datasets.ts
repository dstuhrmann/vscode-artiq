import * as sync_struct from "sipyco/sync_struct";
import { Keypath, Dataset, Datasets, Store } from "./datasets/types";

let setup = (): HTMLElement => {
    let table = document.createElement("table");
    let head = document.createElement("thead");
    let row = document.createElement("tr");
    let body = document.createElement("tbody");

    table.append(head);
    head.append(row);
    table.append(body);
    document.body.append(table);

    [ "Keypath", "Persist", "Value" ].forEach(name => {
        let cell = document.createElement("th");
        cell.setAttribute("scope", "col");
        cell.innerText = name;
        row.append(cell);
    });

    return body;
};

// TODO: apply metadata and pyon's toHuman()
let toHuman = (dataset: Dataset): string => dataset[1];
// TODO: add fromHuman for pc_rpc update calls

let create = (keypath: Keypath, dataset: Dataset) => {
    // TODO: on user input invoke pc_rpc update calls
    let row = document.createElement("tr");
    row.dataset.keypath = keypath;
    body.append(row);
    rows.set(keypath, row);

    let cellKeypath = document.createElement("th");
    cellKeypath.setAttribute("scope", "row");
    let inputKeypath = document.createElement("input");
    inputKeypath.value = keypath;
    cellKeypath.append(inputKeypath);
    row.append(cellKeypath);

    let cellPersist = document.createElement("td");
    let inputPersist = document.createElement("input");
    inputPersist.classList.add("persist");
    inputPersist.setAttribute("type", "checkbox");
    inputPersist.checked = dataset[0];
    cellPersist.append(inputPersist);
    row.append(cellPersist);

    let cellValue = document.createElement("td");
    let inputValue = document.createElement("input");
    inputValue.classList.add("value");
    inputValue.value = toHuman(dataset);
    cellValue.append(inputValue);
    row.append(cellValue);
};

let update = (row: HTMLElement, dataset: Dataset) => {
    let inputPersist = row.querySelector("input.persist");
    (inputPersist as HTMLInputElement).checked = dataset[0];

    let inputValue = row.querySelector("input.value");
    (inputValue as HTMLInputElement).value = toHuman(dataset);
};

let remove = (keypath: Keypath) => {
    rows.get(keypath)?.remove();
    rows.delete(keypath);
};

let init = (sets: Datasets) => {
    body.replaceChildren();
    rows.clear();
    sets.forEach((dataset, keypath) => create(keypath, dataset));
};

// mods may mutate a dataset in place (path: [ keypath, ... ]) instead of replacing
// the whole entry (path: []), so always re-render from the store's current state
let render = (sets: Datasets, keypath: Keypath) => {
    let dataset = sets.get(keypath);
    if (!dataset) return remove(keypath);

    let row = rows.get(keypath);
    if (row) return update(row, dataset);
    create(keypath, dataset);
};

// see: applets/schedule.ts; a mod's leading path element is the dataset it belongs to
let keypath = (mod: sync_struct.SetitemMod | sync_struct.DelitemMod): Keypath => mod.path[0] ?? mod.key;

let body = setup();
let rows = new Map<Keypath, HTMLElement>();

sync_struct.from<Datasets>({
    masterHostname: "localhost",
    notifierName: "datasets",
    // the store is authoritative and already holds the mod's effect, but it is only
    // returned after init, so operate on onReceive's reference instead
    onReceive: (store, mod: sync_struct.Mod) => {
        let sets = (store as Store).struct;

        if (mod.action === "init") return init(sets);
        render(sets, keypath(mod));
    },
    onError: err => console.error("Connection error. Is ARTIQ server running?", err),
});