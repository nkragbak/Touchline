package main

import (
	"os"
	"path/filepath"
	"testing"
)

func TestStoreCareer(t *testing.T) {
	dir := t.TempDir()
	const data = `{"clubs":[{}],"u":{"club":0},"players":{},"fixtures":[]}`
	for _, kind := range []string{"current", "update"} {
		if err := storeCareer(dir, 1, kind, data); err != nil {
			t.Fatal(err)
		}
	}
	if storeCareer(dir, 1, "current", "{") == nil || storeCareer(dir, 1, "../other", data) == nil || storeCareer(dir, 4, "current", data) == nil {
		t.Fatal("invalid input accepted")
	}
	path := filepath.Join(dir, "Touchline", "Saves", "Plads-1.json")
	check := func(name, want string) {
		t.Helper()
		b, err := os.ReadFile(name)
		if err != nil || string(b) != want {
			t.Fatal(name, err)
		}
	}
	check(path, data)
	if err := storeCareer(dir, 1, "current", data+" "); err != nil {
		t.Fatal(err)
	}
	check(path, data+" ")
	if err := storeCareer(dir, 1, "current", ""); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(path); !os.IsNotExist(err) {
		t.Fatal(err)
	}
	check(filepath.Join(filepath.Dir(path), "Plads-1-foer-opdatering.json"), data)
}
