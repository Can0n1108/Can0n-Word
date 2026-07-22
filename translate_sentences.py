#!/usr/bin/env python3
"""Translate all English sentences in cet4-core.json to Chinese."""

import json
import csv
import time
import sys
import os

from deep_translator import GoogleTranslator

JSON_PATH = os.path.join(os.path.dirname(__file__), "public", "cet4-core.json")
CSV_PATH = os.path.join(os.path.dirname(__file__), "public", "cet4-core.csv")

def main():
    # Read JSON
    with open(JSON_PATH, "r", encoding="utf-8") as f:
        data = json.load(f)

    print(f"Loaded {len(data)} entries")

    translator = GoogleTranslator(source="en", target="zh-CN")
    total = len(data)
    success = 0
    fail = 0

    for i, entry in enumerate(data):
        word = entry["word"]
        sentence = entry["sentence"]

        # Skip if already translated
        if "sentenceTranslation" in entry and entry["sentenceTranslation"]:
            success += 1
            continue

        try:
            translation = translator.translate(sentence)
            entry["sentenceTranslation"] = translation
            success += 1
            if (i + 1) % 50 == 0:
                print(f"Progress: {i+1}/{total} - Last: {word} -> {translation[:30]}...")
            time.sleep(0.3)  # Rate limiting
        except Exception as e:
            print(f"ERROR at {i+1} ({word}): {e}", file=sys.stderr)
            fail += 1
            # Retry once after a longer pause
            try:
                time.sleep(2)
                translation = translator.translate(sentence)
                entry["sentenceTranslation"] = translation
                success += 1
                fail -= 1
                print(f"  Retry OK: {word} -> {translation[:30]}...")
            except Exception as e2:
                print(f"  Retry FAILED: {e2}", file=sys.stderr)
                fail += 1

    print(f"\nDone! Success: {success}, Failed: {fail}")

    # Verify all entries have translation
    missing = [e["word"] for e in data if "sentenceTranslation" not in e or not e["sentenceTranslation"]]
    if missing:
        print(f"\nWARNING: {len(missing)} entries missing translation: {missing[:10]}...")
    else:
        print("All entries have translations!")

    # Write JSON
    with open(JSON_PATH, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    print(f"JSON written to {JSON_PATH}")

    # Write CSV
    with open(CSV_PATH, "w", encoding="utf-8", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(["word", "translation", "sentence", "sentenceTranslation"])
        for entry in data:
            writer.writerow([
                entry["word"],
                entry["translation"],
                entry["sentence"],
                entry.get("sentenceTranslation", "")
            ])
    print(f"CSV written to {CSV_PATH}")

    # Verify JSON is valid
    with open(JSON_PATH, "r", encoding="utf-8") as f:
        re_read = json.load(f)
    if len(re_read) == total:
        print(f"JSON verification OK: {len(re_read)} entries")
    else:
        print(f"JSON verification FAILED: expected {total}, got {len(re_read)}")

if __name__ == "__main__":
    main()
