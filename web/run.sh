#!/bin/bash

cd "$(dirname "$0")" || exit 1

for cmd in npm go; do
    if ! command -v "$cmd" >/dev/null 2>&1; then
        echo "Please install $cmd"
        exit 1
    fi
done

npm run build:sipyco
npm install
npm run build:web

# whitelist the standard sipyco ports for broadcast and sync_struct; the master
# control port (pc_rpc, 3251) stays out, since the dashboard only reads and
# nobody along the way asks for credentials
# see: https://git.m-labs.hk/M-Labs/artiq/src/branch/master/doc/manual/default_network_ports.rst

# FIXME: standardize wsproxy port via ARTIQ repo
# an address without a host listens on every interface, so that the dashboard
# is reachable by hostname or IP and not just from this machine
go run main.go --whitelist wsproxy.json :1071