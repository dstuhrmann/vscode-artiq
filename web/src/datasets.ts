import * as sync_struct from "sipyco/sync_struct";

import * as store from "./datasets/store";
import * as units from "./units";
import { Keypath, Dataset, Metadata, Datasets } from "./datasets/types";

type Segment = string;

// every segment of a keypath becomes a node, so "foo.bar" nests "bar" below "foo";
// a node may hold a dataset, group other nodes or, as in ARTIQ's database, do both
type Branch = { children: Map<Segment, Node>, list: HTMLElement };
type Node = Branch & {
    name: Segment,
    keypath: Keypath,
    parent: Branch,
    el: HTMLElement,
    entry: HTMLElement,
    value: HTMLElement,
    metadata: HTMLElement,
    toggle: HTMLButtonElement,
    set?: Dataset,
};

let isNode = (branch: Branch): branch is Node => "parent" in branch;

let root: Branch;

// sipyco encodes every dict as a PYON one, which decodes to a Map; only an
// empty dict arrives as a plain object, see sync_struct's struct()
let entries = (metadata: Metadata): [ string, any ][] =>
    metadata instanceof Map ? [ ...metadata ] : Object.entries(metadata ?? {});

// ARTIQ omits the metadata a dataset was set without and passes the rest along
// as it is, so a key that is there may still hold nothing
let meta = (dataset: Dataset): Metadata => Object.fromEntries(entries(dataset[2])
    .filter(([ , value ]) => value !== null && value !== undefined));

// numpy drops what precision does not need, so 1.500 reads as 1.5 and 2.000 as 2
let trim = (digits: string): string =>
    digits.includes(".") ? digits.replace(/\.?0+$/, "") : digits;

// precision counts the decimals to print at most; without it the value shows
// with as many digits as it takes to tell it apart from its neighbours
let round = (value: number, precision?: number): string => precision === undefined
    ? String(value)
    : trim(value.toFixed(Math.min(Math.max(precision, 0), 100)));

// ARTIQ formats whatever numpy counts as a number, which reaches us as a plain
// number, as a bigint from an int64 or, for a numpy scalar, as a typed array of
// one element; an array of many keeps its __shape__ and is none of that
let numeric = (value: any): number | undefined => {
    if (typeof value === "number") return value;
    if (typeof value === "bigint") return Number(value);
    if (ArrayBuffer.isView(value) && !("__shape__" in value) && (value as any).length === 1)
        return Number((value as any)[0]);
    return undefined;
};

// ARTIQ divides a numeric value by its scale, which defaults to the factor its
// units module ties to the symbol, and appends the unit itself; anything else
// it leaves alone, see short_format() in m-labs/artiq/tools
// TODO: apply pyon's toHuman() to values that are no numbers
let toHuman = (dataset: Dataset): string => {
    let { unit = "", scale = units.scale(unit), precision } = meta(dataset);
    let value = numeric(dataset[1]);

    if (value === undefined) return String(dataset[1] ?? "");

    return round(value / scale, precision) + (unit ? ` ${unit}` : "");
};
// TODO: add fromHuman for pc_rpc update calls

// the value carries unit, scale and precision already, so only list what is left
let toHumanMeta = (dataset: Dataset): string => Object.entries(meta(dataset))
    .filter(([ name ]) => ![ "unit", "scale", "precision" ].includes(name))
    .map(([ name, value ]) => `${name}: ${value}`)
    .join(", ");

let collapse = (node: Node, state: boolean) => {
    node.el.classList.toggle("collapsed", state);
    node.toggle.textContent = state ? "▸" : "▾";
    node.toggle.setAttribute("aria-expanded", String(!state));
    node.toggle.title = `${state ? "Expand" : "Collapse"} ${node.keypath}`;
};

// only a branch offers the toggle; leaves keep it hidden to stay aligned
let mark = (branch: Branch) => {
    if (!isNode(branch)) return;
    branch.el.classList.toggle("branch", branch.children.size > 0);
};

// keep siblings ordered by name, so late arrivals do not end up appended
let insert = (parent: Branch, node: Node) => {
    let siblings = [ ...parent.children.values() ].sort((a, b) => a.name.localeCompare(b.name));
    let next = siblings[siblings.indexOf(node) + 1];
    parent.list.insertBefore(node.el, next?.el ?? null);
};

let create = (parent: Branch, name: Segment, keypath: Keypath): Node => {
    let el = document.createElement("div");
    el.classList.add("node");
    el.dataset.keypath = keypath;

    let entry = document.createElement("div");
    entry.classList.add("entry");
    el.append(entry);

    let toggle = document.createElement("button");
    toggle.classList.add("toggle");
    toggle.setAttribute("type", "button");
    entry.append(toggle);

    // TODO: on user input invoke pc_rpc delete and set calls to rename
    let label = document.createElement("span");
    label.classList.add("name");
    label.innerText = name;
    entry.append(label);

    let value = document.createElement("span");
    value.classList.add("value");
    entry.append(value);

    // wraps onto its own line below the value, see datasets.css
    let metadata = document.createElement("span");
    metadata.classList.add("metadata");
    entry.append(metadata);

    let list = document.createElement("div");
    list.classList.add("list");
    el.append(list);

    let node: Node = { name, keypath, parent, el, entry, value, metadata, toggle, list, children: new Map() };
    toggle.addEventListener("click", () => collapse(node, !node.el.classList.contains("collapsed")));
    collapse(node, false);

    parent.children.set(name, node);
    insert(parent, node);
    mark(parent);

    return node;
};

let node = (keypath: Keypath): Node => {
    let path: Segment[] = [];

    return keypath.split(".").reduce((parent: Branch, name) => {
        path.push(name);
        return parent.children.get(name) ?? create(parent, name, path.join("."));
    }, root) as Node;
};

let find = (keypath: Keypath): Node | undefined => keypath.split(".")
    .reduce((parent: Branch | undefined, name) => parent?.children.get(name), root) as Node | undefined;

// TODO: on user input invoke pc_rpc update calls; values are read-only for now
let update = (node: Node, dataset: Dataset) => {
    node.set = dataset;
    node.el.classList.add("dataset");

    // whether a dataset persists an ARTIQ restart shows as upright rather than italic
    node.el.classList.toggle("persist", dataset[0]);
    node.entry.title = `${dataset[0] ? "Persists" : "Does not persist"} ARTIQ restart`;

    node.value.innerText = toHuman(dataset);
    node.metadata.innerText = toHumanMeta(dataset);
};

let detach = (node: Node) => {
    node.set = undefined;
    node.el.classList.remove("dataset", "persist");
    node.entry.removeAttribute("title");
    node.value.innerText = "";
    node.metadata.innerText = "";
};

// a node outlives its dataset for as long as it still groups others
let prune = (node: Node) => {
    let branch: Branch = node;

    while (isNode(branch) && !branch.set && branch.children.size === 0) {
        branch.el.remove();
        branch.parent.children.delete(branch.name);
        branch = branch.parent;
    }

    mark(branch);
};

let remove = (keypath: Keypath) => {
    let target = find(keypath);
    if (!target) return;

    detach(target);
    prune(target);
};

let init = (sets: Datasets) => {
    root.list.replaceChildren();
    root.children.clear();
    sets.forEach((dataset, keypath) => update(node(keypath), dataset));
};

// mods may mutate a dataset in place (path: [ keypath, ... ]) instead of replacing
// the whole entry (path: []), so always re-render from the store's current state
let render = (sets: Datasets, keypath: Keypath) => {
    let dataset = sets.get(keypath);
    if (!dataset) return remove(keypath);

    update(node(keypath), dataset);
};

// see: applets/schedule.ts; a mod's leading path element is the dataset it belongs to
let keypath = (mod: sync_struct.SetitemMod | sync_struct.DelitemMod): Keypath => mod.path[0] ?? mod.key;

export let setup = (el: HTMLElement) => {
    let tree = document.createElement("div");
    tree.classList.add("tree");
    el.append(tree);

    root = { children: new Map(), list: tree };

    // a connection that was lost and opened again starts over with an init mod,
    // so the tree is grown from whatever the master holds by then
    store.onUpdate((sets, mod) => {
        if (mod.action === "init") return init(sets);
        render(sets, keypath(mod));
    });
};
