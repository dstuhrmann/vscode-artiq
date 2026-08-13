# ARTIQ for Web

## Quickstart

* execute run.sh
* navigate browser to one of the example frontends,
  e. g. localhost:1071/datasets

The server listens on every interface, so the machine running it serves the
dashboard to the rest of the network as well, e. g. myhost:1071/datasets. The
page reaches the proxy under that same hostname, but the proxy dials the ARTIQ
master on its own behalf from the machine both share, so it always connects to
localhost and wsproxy.json whitelists ports alone. Note that neither the page
nor the proxy asks anyone for credentials, which is why the whitelist covers
the read-only broadcast and sync_struct ports only and leaves the master's
control port (pc_rpc) out.
