# ARTIQ for Web

## Quickstart

* execute run.sh
* navigate browser to one of the example frontends,
  e. g. localhost:1071/datasets

The server listens on every interface, so the machine running it serves the
dashboard to the rest of the network as well, e. g. myhost:1071/datasets. It
proxies to the ARTIQ master on its own behalf, which keeps the whitelist in
wsproxy.json addressing the master as localhost. Note that neither the page
nor the proxy asks anyone for credentials.
