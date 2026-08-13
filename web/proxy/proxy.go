package proxy

import (
	"bufio"
	"context"
	"errors"
	"io"
	"log"
	"net"
	"net/http"
	"strings"
	"time"

	"github.com/coder/websocket"
)

func listenWsServeTcp(wsConn *websocket.Conn, tcpConn net.Conn) {
	ctx := context.Background()

	for {
		_, msg, err := wsConn.Read(ctx)
		if err != nil {
			code := websocket.CloseStatus(err)
			if code == websocket.StatusNormalClosure || code == websocket.StatusGoingAway {
				log.Println("ws closed")
			} else {
				log.Printf("ws read error: %v", err)
			}
			return
		}

		_, err = tcpConn.Write(msg)
		if err != nil {
			log.Printf("tcp write err: %v", err)
			return
		}
	}
}

func listenTcpServeWs(tcpConn net.Conn, wsConn *websocket.Conn) {
	r := bufio.NewReader(tcpConn)

	for {
		msg, err := r.ReadBytes('\n')
		if err != nil {
			if errors.Is(err, io.EOF) {
				log.Println("tcp closed")
			} else {
				log.Printf("tcp read error: %v", err)
			}
			return
		}

		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		err = wsConn.Write(ctx, websocket.MessageText, msg)
		cancel()
		if err != nil {
			log.Printf("ws write err: %v", err)
			return
		}
	}
}

// The page reaches this server under its hostname and names the master in the
// request the same way, because from the network that is where the master sits.
// The proxy however dials it on its own behalf from the machine both share, so
// the tcp end of the conversion is local and only the port is taken from the
// request. Callers use this for the whitelist as well, so that the address a
// page asks for and the address dialed here are decided by the same rule.
func Port(r *http.Request) string {
	target := r.URL.Path[len("/proxy/"):]

	// FIXME: does not support IPv6
	if i := strings.LastIndex(target, ":"); i != -1 {
		return target[i+1:]
	}

	return target
}

func HandlerFunc(w http.ResponseWriter, r *http.Request) {
	wsConn, err := websocket.Accept(w, r, nil)
	if err != nil {
		log.Printf("ws accept err: %v", err)
		return
	}
	defer wsConn.Close(websocket.StatusNormalClosure, "")

	tcpConn, err := net.Dial("tcp", net.JoinHostPort("localhost", Port(r)))
	if err != nil {
		log.Printf("tcp accept err: %v", err)
		wsConn.Close(websocket.StatusInternalError, err.Error())
		return
	}
	defer tcpConn.Close()

	go listenWsServeTcp(wsConn, tcpConn)
	listenTcpServeWs(tcpConn, wsConn)
}
