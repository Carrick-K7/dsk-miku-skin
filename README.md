# dsk-miku-skin

Hatsune Miku skin for the DeepSeek Harness (dsh) web GUI: token-level theme
override (初音色 #39C5BB turquoise on teal-tinted black/white surfaces) + teal
favicon.

Pure client-side plugin — it only overrides the official `--dsw-static-*` /
`--dsw-alias-*` CSS token variables, so it works on stock dsh web builds with
zero core changes and is fully reversible (removing the plugin restores the
original theme).

## Install

```sh
dsh plugin --profile web add "file:/path/to/dsk-miku-skin"
```

or add `"dsk-miku-skin": "file:/path/to/dsk-miku-skin"` to the profile's
`package.json` dependencies and register the plugin row via the profile's
`cordis.patch.yml`:

```yaml
- insert:
    - id: dsk-miku-skin
      name: 'dsk-miku-skin'
```

Then restart `dsh web`.

## Revert

Remove the `dsk-miku-skin` row from `cordis.patch.yml`, drop the dependency,
run `pnpm install` in the profile, and restart.

## License

MIT
