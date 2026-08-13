/*
 * The dashboard: one page holding every view as a pane.
 *
 * A pane that is not selected is hidden with CSS and keeps running, so the
 * datasets that arrived, the log records collected and the applets on the grid
 * are all still there when the user comes back to it.
 */

import "./common.css";
import "./datasets.css";
import "./applets.css";

import * as connection from "./connection";
import * as store from "./datasets/store";
import * as schedule from "./schedule";
import * as log from "./log";
import * as datasets from "./datasets";
import * as applets from "./applets";

type Name = string;

type View = {
    name: Name, // names the pane in the URL as well
    title: string,
    setup: (el: HTMLElement) => void,
    // a pane that lays out for the size of its container needs to hear that it
    // has one again, see applets.show()
    show?: () => void,
};

let views: View[] = [
    { name: "scheduler", title: "Scheduler", setup: schedule.setup },
    { name: "log", title: "Log", setup: log.setup, show: log.show },
    { name: "dataset", title: "Datasets", setup: datasets.setup },
    { name: "applets", title: "Applets", setup: applets.setup, show: applets.show },
];

type Pane = { view: View, tab: HTMLButtonElement, el: HTMLElement };
let panes: Pane[] = [];

let select = (name: Name) => {
    let selected = panes.find(p => p.view.name === name) ?? panes[0];

    panes.forEach(pane => {
        let on = pane === selected;
        pane.el.classList.toggle("selected", on);
        pane.tab.classList.toggle("selected", on);
        pane.tab.setAttribute("aria-selected", String(on));
    });

    selected.view.show?.();
};

let build = (view: View, tabs: HTMLElement, panels: HTMLElement): Pane => {
    let tab = document.createElement("button");
    tab.setAttribute("type", "button");
    tab.setAttribute("role", "tab");
    tab.classList.add("tab");
    tab.innerText = view.title;
    // the hash carries the selection, so a pane can be linked to and is still
    // the one showing after a reload
    tab.addEventListener("click", () => location.hash = view.name);
    tabs.append(tab);

    let el = document.createElement("section");
    el.classList.add("pane");
    el.id = `pane-${view.name}`;
    panels.append(el);

    return { view, tab, el };
};

let el = (id: string): HTMLElement => document.getElementById(id)!;

connection.setup(el("connection"));

let tabs = el("tabs");
let panels = el("panes");
panes = views.map(view => build(view, tabs, panels));

// the panes listen for what the store publishes, so they are all built before a
// single mod can arrive
panes.forEach(pane => pane.view.setup(pane.el));
store.connect();

window.addEventListener("hashchange", () => select(location.hash.slice(1)));
select(location.hash.slice(1));
