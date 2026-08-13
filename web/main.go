package main

import (
	"encoding/json"
	"flag"
	"fmt"
	"log"
	"net"
	"net/http"
	"os"
	"regexp"
	"slices"
	"strings"

	"web-artiq/proxy"
)

var viewName = regexp.MustCompile(`^[a-z0-9_-]+$`)

func stylesheet(href string) string {
	return fmt.Sprintf(`<link href="%s" rel="stylesheet">`, href)
}

func viewHandler(w http.ResponseWriter, r *http.Request) {
	if r.URL.Path == "/" {
		http.ServeFile(w, r, "static/index.html")
		return
	}

	view := r.URL.Path[1:]

	// A view exists only if esbuild emitted a bundle for it. Checking the name
	// first keeps the path out of os.Stat and out of the response below.
	if !viewName.MatchString(view) {
		http.NotFound(w, r)
		return
	}
	if _, err := os.Stat(fmt.Sprintf("static/%s.js", view)); err != nil {
		http.NotFound(w, r)
		return
	}

	// common.css comes first so the per view stylesheet can override it. Views
	// without one (log, schedule) just get the shared base styles.
	styles := stylesheet("/static/common.css")
	if _, err := os.Stat(fmt.Sprintf("static/%s.css", view)); err == nil {
		styles += stylesheet(fmt.Sprintf("/static/%s.css", view))
	}

	fmt.Fprintf(w, `
		<!DOCTYPE html>
		<html>
			<head>
				%s
			</head>
			<body>
				<script type="module" src="/static/%s.js"></script>
			</body>
		</html>
	`, styles, view)
}

func fileHandler(w http.ResponseWriter, r *http.Request) {
	http.ServeFile(w, r, r.URL.Path[1:])
}

// An address without a host listens on every interface, which is what serves
// the dashboard to the network. Name the machine in the log line then, so the
// URL can be handed to someone else as printed.
func advertised(addr string) string {
	host, port, err := net.SplitHostPort(addr)
	if err != nil || host != "" {
		return addr
	}

	name, err := os.Hostname()
	if err != nil {
		return addr
	}

	return net.JoinHostPort(name, port)
}

// The whitelist gates every proxy connection, so a path that yields no list at
// all denies the whole dashboard its data. Say so instead of serving 403s only.
func whitelist(path string) []string {
	list := []string{}

	if path == "" {
		log.Print("no --whitelist given, refusing every proxy connection")
		return list
	}

	j, err := os.ReadFile(path)
	if err != nil {
		log.Fatalf("whitelist %s: %v", path, err)
	}

	if err := json.Unmarshal(j, &list); err != nil {
		log.Fatalf("whitelist %s: %v", path, err)
	}

	return list
}

func main() {
	wlPath := flag.String("whitelist", "", "path to a JSON array of proxyable ports")
	flag.Parse()

	args := flag.Args()
	if len(args) < 1 {
		log.Fatal("missing URI argument")
	}

	// flag.Parse() stops at the first non-flag argument, so anything flag
	// shaped behind the address would be dropped without a word
	for _, arg := range args[1:] {
		if strings.HasPrefix(arg, "-") {
			log.Fatalf("%s needs to precede the URI argument", arg)
		}
	}

	wl := whitelist(*wlPath)

	http.HandleFunc("/", viewHandler)
	http.HandleFunc("/static/", fileHandler)
	http.HandleFunc("/proxy/", func(w http.ResponseWriter, r *http.Request) {
		if !slices.Contains(wl, proxy.Port(r)) {
			w.WriteHeader(403)
			w.Write([]byte("403 - Forbidden\n"))
			return
		}

		proxy.HandlerFunc(w, r)
	})

	log.Printf("Listening at http://%s", advertised(args[0]))
	log.Fatal(http.ListenAndServe(args[0], nil))
}
