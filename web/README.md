# ARTIQ for Web

## Quickstart

* execute run.sh
* navigate browser to localhost:1071

The dashboard is a single page holding the scheduler, the log, the datasets and
the applets as panes. Which one is selected sits in the URL, e. g.
localhost:1071/#log, so a pane can be linked to and is still the one showing
after a reload. Every pane keeps running while another one is on screen and none
of them ever writes to the master.

`src/dashboard.json` is copied to `static/` next to the bundle, so what it holds
can be changed without building again.

The server listens on every interface, so the machine running it serves the
dashboard to the rest of the network as well, e. g. myhost:1071. The
page reaches the proxy under that same hostname, but the proxy dials the ARTIQ
master on its own behalf from the machine both share, so it always connects to
localhost and wsproxy.json whitelists ports alone. Note that neither the page
nor the proxy asks anyone for credentials, which is why the whitelist covers
the read-only broadcast and sync_struct ports only and leaves the master's
control port (pc_rpc) out.
