package wechatcode

import (
	"context"
	"os"
	"path/filepath"
	"testing"
)

func TestLocalStoreSave(t *testing.T) {
	root := t.TempDir()
	data := []byte("fake-png-bytes")

	storeWithBase := NewLocalStore(root, "http://172.16.60.233:18081/")
	gotURL, err := storeWithBase.Save(context.Background(), "static/share/mini-codes/v1/develop/abc.png", "image/png", data)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if gotURL != "http://172.16.60.233:18081/uploads/static/share/mini-codes/v1/develop/abc.png" {
		t.Fatalf("unexpected url: %s", gotURL)
	}
	saved, err := os.ReadFile(filepath.Join(root, "static", "share", "mini-codes", "v1", "develop", "abc.png"))
	if err != nil || string(saved) != string(data) {
		t.Fatalf("saved file mismatch: err=%v data=%q", err, string(saved))
	}

	storeRelative := NewLocalStore(root, "")
	relURL, err := storeRelative.Save(context.Background(), "static/share/mini-codes/v1/develop/rel.png", "image/png", data)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if relURL != "/uploads/static/share/mini-codes/v1/develop/rel.png" {
		t.Fatalf("unexpected relative url: %s", relURL)
	}

	if _, err := storeRelative.Save(context.Background(), "../escape.png", "image/png", data); err == nil {
		t.Fatalf("expected path traversal rejection")
	}
}
