# Dev Grab

Dev-only element grabber for Frappe Desk. Copies the context of any element
(route, doctype, docname, fieldname, fieldtype, label, section, tab, button,
child-table row, selector, HTML) so an AI coding agent knows exactly what you
mean, with no codebase search needed.

Active only when `developer_mode` is on.

## Install

```bash
bench get-app https://github.com/techountant/dev_grab
bench --site <site> install-app dev_grab
```

## Use

- `Ctrl+Shift+X`: toggle grab mode
- Click an element: copy its context
- Drag a rectangle: copy every field, button, section and row inside it
- Hold `Shift`: stay in grab mode for multiple grabs
- `Esc`: exit

The copied text is also logged to the console.

## License

MIT
