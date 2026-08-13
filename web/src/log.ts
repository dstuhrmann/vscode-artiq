import * as broadcast from "sipyco/broadcast";

import * as connection from "./connection";
import { config } from "./config";

type Record = [
    level: number,
    source: string,
    time: number,
    message: string,
];

let host: HTMLElement;
let body: HTMLElement;

// the pane scrolls, not the window, and a hidden pane has no size to measure at
// all, so both are remembered while the user is looking
let following = true;
let offset = 0;

let append = (celltype: "th" | "td", entries: any[], parent: HTMLElement) => {
    let row = document.createElement("tr");
    entries.forEach(v => {
        let cell = document.createElement(celltype);
        cell.innerText = v;
        row.append(cell);
    });
    parent.append(row);
};

let atBottom = () => host.scrollHeight - host.scrollTop - host.clientHeight <= 1;
let toBottom = () => host.scrollTop = host.scrollHeight;

// the master keeps no backlog, so records missed while the page was away are
// gone for good and the oldest ones here are the ones to let go of
let trim = () => {
    while (body.childElementCount > config.logLimit) body.firstElementChild!.remove();
};

export let setup = (el: HTMLElement) => {
    host = el;

    let table = document.createElement("table");
    table.classList.add("log");

    let head = document.createElement("thead");
    body = document.createElement("tbody");
    append("th", [ "level", "source", "time", "message" ], head);

    table.append(head, body);
    host.append(table);

    host.addEventListener("scroll", () => {
        following = atBottom();
        offset = host.scrollTop;
    });

    connection.keep("log", onClose => broadcast.subscribe({
        masterHostname: location.hostname,
        targetName: "log",
        // records collected so far stay: a reconnect carries no backlog to
        // rebuild from, it just continues the list
        onReceive: (record: Record) => {
            append("td", record, body);
            trim();
            if (following) toBottom();
        },
        onClose,
        onError: err => console.error("log: Connection error. Is ARTIQ server running?", err),
    }));
};

// a hidden pane is scrolled back to the top by the browser, so the place the
// user left the log at is taken up again
export let show = () => following ? toBottom() : host.scrollTop = offset;
