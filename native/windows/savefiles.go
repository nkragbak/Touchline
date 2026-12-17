package main

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
)

func storeCareer(docs string, slot int, kind, raw string) error {
	if slot < 1 || slot > 3 || (kind != "current" && kind != "update") {
		return fmt.Errorf("invalid slot")
	}
	dir := filepath.Join(docs, "Touchline", "Saves")
	name := fmt.Sprintf("Plads-%d", slot)
	if kind == "update" {
		name += "-foer-opdatering"
	}
	dest := filepath.Join(dir, name+".json")
	if raw == "" {
		err := os.Remove(dest)
		if os.IsNotExist(err) {
			return nil
		}
		return err
	}
	var s struct {
		Clubs    []json.RawMessage
		U        *struct{ Club int }
		Players  json.RawMessage
		Fixtures json.RawMessage
	}
	if json.Unmarshal([]byte(raw), &s) != nil || s.U == nil || s.U.Club < 0 || s.U.Club >= len(s.Clubs) || len(s.Players) == 0 || len(s.Fixtures) == 0 {
		return fmt.Errorf("invalid career")
	}
	if err := os.MkdirAll(dir, 0700); err != nil {
		return err
	}
	f, err := os.CreateTemp(dir, ".touchline-*")
	if err != nil {
		return err
	}
	defer os.Remove(f.Name())
	if _, err = f.WriteString(raw); err == nil {
		err = f.Sync()
	}
	if closeErr := f.Close(); err == nil {
		err = closeErr
	}
	if err != nil {
		return err
	}
	return os.Rename(f.Name(), dest)
}
