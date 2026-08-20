import * as sync_struct from "sipyco/sync_struct";

let store = sync_struct.from({
    masterHostname: "localhost",
    notifierName: "schedule",
    onReceive: store => console.log(store.struct),
    onError: err => console.error("Connection error. Is ARTIQ server running?", err),
});

let paneId = "schedule"
const pane = document.getElementById(paneId);
if (!pane) throw new Error(`No element with id "${paneId}"`);
