import * as sync_struct from "sipyco/sync_struct";
import { Dict } from "sipyco/pyon";

import * as connection from "./connection";

type Id = number;

// see: artiq/master/scheduler.py, the notification dict of a Run; the extension
// describes the same thing as run.SyncInfo
type Expid = {
    file: string,
    class_name: string,
    repo_rev?: string,
};

type Run = {
    pipeline: string,
    expid: Expid,
    priority: number,
    due_date: number | null,
    status: string,
};

type Runs = Dict<Id, Run>;

type Column = {
    title: string,
    cell: (rid: Id, run: Run) => string,
};

// ARTIQ counts a due date in seconds since the epoch and leaves it out for a run
// that is due right away
let due = (at: number | null | undefined): string =>
    at === null || at === undefined ? "" : new Date(at * 1000).toLocaleString();

// the columns of the extension's schedule view, see src/webviews/schedule.ts,
// minus everything it lets the user do to a run: this pane only displays
let columns: Column[] = [
    { title: "RID", cell: rid => String(rid) },
    { title: "Pipeline", cell: (_, run) => run.pipeline },
    { title: "Status", cell: (_, run) => run.status },
    { title: "Prio", cell: (_, run) => String(run.priority) },
    { title: "Due date", cell: (_, run) => due(run.due_date) },
    { title: "Revision", cell: (_, run) => run.expid?.repo_rev ?? "w/o repo" },
    { title: "File", cell: (_, run) => run.expid?.file ?? "" },
    { title: "Class name", cell: (_, run) => run.expid?.class_name ?? "" },
];

let body: HTMLElement;

let row = (rid: Id, run: Run) => {
    let tr = document.createElement("tr");

    columns.forEach(column => {
        let td = document.createElement("td");
        td.innerText = column.cell(rid, run);
        tr.append(td);
    });

    body.append(tr);
};

// a run's fields arrive one mod at a time and a pipeline holds a handful of runs
// at most, so the rows are drawn again from the store instead of being patched
let render = (runs: Runs) => {
    body.replaceChildren();

    [ ...runs ]
        // the master hands out the runs in no particular order, the rid counts up
        .sort(([ a ], [ b ]) => a - b)
        .forEach(([ rid, run ]) => row(rid, run));
};

export let setup = (el: HTMLElement) => {
    let table = document.createElement("table");
    table.classList.add("schedule");

    let head = document.createElement("thead");
    let headings = document.createElement("tr");
    columns.forEach(column => {
        let th = document.createElement("th");
        th.innerText = column.title;
        headings.append(th);
    });
    head.append(headings);

    body = document.createElement("tbody");
    table.append(head, body);
    el.append(table);

    connection.keep("schedule", onClose => {
        // from() only settles once the init mod arrives, which never happens
        // while the master is unreachable, so the store comes from onReceive
        sync_struct.from<Runs>({
            masterHostname: location.hostname,
            notifierName: "schedule",
            onReceive: store => render(store.struct as Runs),
            onClose,
            onError: err => console.error("schedule: Connection error. Is ARTIQ server running?", err),
        });
    });
};
