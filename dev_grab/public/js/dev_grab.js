// dev_grab: Ctrl+Shift+X → hover → click copies element context for AI agents. Esc exits.
// Loads only when developer_mode is on.
(() => {
	if (window.__dev_grab) return;
	window.__dev_grab = true;

	const ready = (fn) =>
		window.frappe && frappe.boot ? fn() : setTimeout(() => ready(fn), 300);

	ready(() => {
		if (!frappe.boot.developer_mode) return;

		let active = false;
		let target = null;

		const box = document.createElement("div");
		const tag = document.createElement("div");
		Object.assign(box.style, {
			position: "fixed", pointerEvents: "none", zIndex: 2147483646,
			border: "2px solid #f43f5e", background: "rgba(244,63,94,.08)",
			borderRadius: "3px", display: "none", transition: "all 60ms",
		});
		Object.assign(tag.style, {
			position: "fixed", pointerEvents: "none", zIndex: 2147483647,
			background: "#f43f5e", color: "#fff", font: "11px/1.4 monospace",
			padding: "2px 6px", borderRadius: "3px", display: "none",
			maxWidth: "60vw", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
		});
		const badge = document.createElement("div");
		Object.assign(badge.style, {
			position: "fixed", bottom: "12px", right: "12px", zIndex: 2147483647,
			background: "#111827", color: "#fff", font: "12px/1.4 monospace",
			padding: "6px 10px", borderRadius: "6px", display: "none", pointerEvents: "none",
		});
		let badgeTimer;
		const say = (msg, ms) => {
			clearTimeout(badgeTimer);
			badge.textContent = msg;
			badge.style.display = "block";
			if (ms) badgeTimer = setTimeout(() => (badge.style.display = active ? "block" : "none", active && (badge.textContent = IDLE)), ms);
		};
		const IDLE = "dev_grab: click or drag area · Shift = multi · Esc exit";
		document.body.append(box, tag, badge);

		const clean = (s, n = 80) => (s || "").replace(/\s+/g, " ").trim().slice(0, n);

		const selectorOf = (el) => {
			const parts = [];
			while (el && el.nodeType === 1 && parts.length < 5) {
				if (el.id) { parts.unshift("#" + CSS.escape(el.id)); break; }
				let p = el.tagName.toLowerCase();
				const fn = el.getAttribute("data-fieldname");
				const lbl = el.getAttribute("data-label");
				if (fn) p += `[data-fieldname="${fn}"]`;
				else if (lbl) p += `[data-label="${lbl}"]`;
				else {
					const cls = [...el.classList].filter((c) => !/^(active|show|hover|focus)/.test(c)).slice(0, 2);
					if (cls.length) p += "." + cls.map(CSS.escape).join(".");
				}
				parts.unshift(p);
				if (fn) break;
				el = el.parentElement;
			}
			return parts.join(" > ");
		};

		const fieldInfo = (el) => {
			const ctl = el.closest("[data-fieldname]");
			if (!ctl) return null;
			const fn = ctl.getAttribute("data-fieldname");
			const frm = window.cur_frm;
			const out = { fieldname: fn };

			// child table row?
			const gridRow = el.closest(".grid-row[data-name]");
			const gridCtl = el.closest(".frappe-control[data-fieldtype='Table']");
			if (gridRow && gridCtl) {
				const tfn = gridCtl.getAttribute("data-fieldname");
				const tdf = frm && frm.fields_dict[tfn] && frm.fields_dict[tfn].df;
				out.table = `${tfn} (${tdf ? tdf.options : "?"})`;
				out.row = `#${gridRow.getAttribute("data-idx") || "?"} name=${gridRow.getAttribute("data-name")}`;
				const cdt = tdf && tdf.options;
				const cdf = cdt && frappe.meta.get_docfield(cdt, fn);
				if (cdf) Object.assign(out, { fieldtype: cdf.fieldtype, label: cdf.label, options: cdf.options });
				return out;
			}
			const df = frm && frm.fields_dict[fn] && frm.fields_dict[fn].df;
			if (df) {
				Object.assign(out, { fieldtype: df.fieldtype, label: df.label, options: df.options });
				if (df.depends_on) out.depends_on = df.depends_on;
				if (df.is_custom_field) out.custom_field = 1;
				const v = frm.doc && frm.doc[fn];
				if (v != null && typeof v !== "object") out.value = clean(String(v), 60);
			} else {
				out.fieldtype = ctl.getAttribute("data-fieldtype") || undefined;
			}
			return out;
		};

		const collect = (el, full = true) => {
			const L = [];
			const add = (k, v) => v != null && v !== "" && L.push(`${k}: ${v}`);
			const route = frappe.get_route ? frappe.get_route() : [];
			add("url", location.origin + location.pathname + location.search);
			add("route", route.join("/"));
			add("site", frappe.boot.sitename);

			const view = route[0];
			const frm = window.cur_frm;
			const inForm = frm && el.closest(".form-layout, .form-page, .page-head, .form-dashboard, .form-footer, .layout-main");
			if (view === "Form" && frm) {
				add("view", "Form");
				add("doctype", frm.doctype + (frm.meta.custom ? " (custom doctype)" : ""));
				add("module", frm.meta.module);
				add("docname", frm.docname);
				add("docstatus", frm.doc.docstatus);
				if (frm.doc.workflow_state) add("workflow_state", frm.doc.workflow_state);
			} else if (view === "List" || view === "Report" || view === "Kanban") {
				add("view", view);
				add("doctype", route[1]);
				const row = el.closest("[data-name]");
				if (row) add("row", row.getAttribute("data-name"));
			} else if (view) {
				add("view", view);
				if (window.cur_page && cur_page.page) add("page", cur_page.page.id || cur_page.page.label);
			}

			if (inForm || view === "Form") {
				const tab = el.closest(".tab-pane");
				if (tab) {
					const tl = document.querySelector(`[data-toggle="tab"][href="#${tab.id}"], [aria-controls="${tab.id}"]`);
					add("tab", clean(tl ? tl.textContent : tab.id));
				}
				const sec = el.closest(".form-section");
				if (sec) {
					const h = sec.querySelector(".section-head");
					add("section", clean(h ? h.textContent : "") || sec.getAttribute("data-fieldname") || "(unnamed)");
				}
				const f = fieldInfo(el);
				if (f) Object.entries(f).forEach(([k, v]) => v !== undefined && add("field." + k, v));
			}

			const btn = el.closest("button, a.btn, .btn, .dropdown-item");
			if (btn) {
				add("button", clean(btn.textContent || btn.getAttribute("title") || btn.getAttribute("data-label")));
				const grp = btn.closest(".inner-group-button");
				if (grp) add("button.group", grp.getAttribute("data-label"));
				if (btn.closest(".page-actions, .custom-actions, .inner-group-button"))
					add("button.hint", "likely frm.add_custom_button / page.set_primary_action in client JS");
			}

			if (!full) return L;
			add("element", `<${el.tagName.toLowerCase()}> "${clean(el.textContent, 60)}"`);
			add("selector", selectorOf(el));
			let html = el.outerHTML;
			if (html.length > 400) html = html.slice(0, 400) + " …";
			L.push("html: " + html.replace(/\s+/g, " "));
			return "[dev_grab]\n" + L.join("\n");
		};

		const copy = async (text) => {
			try {
				await navigator.clipboard.writeText(text);
			} catch {
				const ta = document.createElement("textarea");
				ta.value = text;
				ta.style.position = "fixed";
				ta.style.opacity = "0";
				document.body.appendChild(ta);
				ta.select();
				document.execCommand("copy");
				ta.remove();
			}
		};

		const label = (el) => {
			const ctl = el.closest("[data-fieldname]");
			const fn = ctl && ctl.getAttribute("data-fieldname");
			const btn = el.closest("button, .btn");
			return fn ? `field: ${fn}` : btn ? `button: ${clean(btn.textContent, 40)}` : el.tagName.toLowerCase();
		};

		const draw = (el) => {
			const r = el.getBoundingClientRect();
			Object.assign(box.style, { display: "block", top: r.top + "px", left: r.left + "px", width: r.width + "px", height: r.height + "px" });
			tag.textContent = label(el);
			Object.assign(tag.style, { display: "block", top: Math.max(0, r.top - 20) + "px", left: r.left + "px" });
		};

		const stop = () => {
			active = false;
			target = null;
			box.style.display = tag.style.display = "none";
			document.documentElement.style.cursor = "";
			clearTimeout(badgeTimer);
			badge.style.display = "none";
		};

		document.addEventListener("keydown", (e) => {
			if (e.ctrlKey && e.shiftKey && (e.key === "X" || e.key === "x")) {
				e.preventDefault();
				if (e.repeat) return;
				if (active) return stop();
				active = true;
				document.documentElement.style.cursor = "crosshair";
				say(IDLE);
			} else if (active && e.key === "Escape") {
				stop();
			}
		}, true);

		// ---- area (rectangle) selection ----
		const marq = document.createElement("div");
		Object.assign(marq.style, {
			position: "fixed", pointerEvents: "none", zIndex: 2147483646, display: "none",
			border: "1px dashed #3b82f6", background: "rgba(59,130,246,.10)",
		});
		document.body.append(marq);
		let start = null, dragging = false, justDragged = false;

		const rectOf = (a, b) => ({
			left: Math.min(a.x, b.x), top: Math.min(a.y, b.y),
			right: Math.max(a.x, b.x), bottom: Math.max(a.y, b.y),
		});
		const inside = (r, R) => {
			if (!r.width && !r.height) return false;
			const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
			return cx >= R.left && cx <= R.right && cy >= R.top && cy <= R.bottom;
		};

		const collectArea = (R) => {
			const SEL = "[data-fieldname], button, a.btn, .section-head, .list-row-container, .indicator-pill, h1, h2, h3, h4, .title-text";
			const picked = [];
			for (const el of document.querySelectorAll(SEL)) {
				if (el === marq || el.closest(".dev-grab-ui")) continue;
				if (!inside(el.getBoundingClientRect(), R)) continue;
				if (picked.some((p) => p.contains(el) && !p.matches(".list-row-container"))) continue;
				picked.push(el);
				if (picked.length >= 150) break;
			}
			const lines = [];
			const seen = new Set();
			for (const el of picked) {
				let line;
				if (el.matches("[data-fieldname]")) {
					const f = fieldInfo(el) || {};
					line = `field ${f.fieldname}` + (f.fieldtype ? ` (${f.fieldtype}${f.options ? ":" + f.options : ""})` : "") +
						(f.label ? ` "${f.label}"` : "") + (f.value ? ` = ${f.value}` : "") +
						(f.table ? `  [table ${f.table} row ${f.row}]` : "");
				} else if (el.matches(".list-row-container")) {
					const n = el.querySelector("[data-name]");
					line = `list-row ${n ? n.getAttribute("data-name") : "?"}: ${clean(el.textContent, 120)}`;
				} else if (el.matches("button, a.btn")) {
					const t = clean(el.textContent || el.getAttribute("title"), 50);
					if (!t) continue;
					const grp = el.closest(".inner-group-button");
					line = `button "${t}"` + (grp ? ` (group ${grp.getAttribute("data-label")})` : "");
				} else if (el.matches(".section-head")) {
					line = `section "${clean(el.textContent, 60)}"`;
				} else {
					const t = clean(el.textContent, 80);
					if (!t) continue;
					line = `${el.matches(".indicator-pill") ? "status" : "heading"} "${t}"`;
				}
				if (!seen.has(line)) { seen.add(line); lines.push(line); }
			}
			const ctx = collect(document.body, false);
			const W = Math.round(R.right - R.left), H = Math.round(R.bottom - R.top);
			return `[dev_grab area ${W}x${H} @ ${Math.round(R.left)},${Math.round(R.top)} — ${lines.length} items]\n` +
				ctx.join("\n") + "\nitems:\n" + (lines.map((l) => "- " + l).join("\n") || "- (none; text: " + clean(document.elementsFromPoint((R.left+R.right)/2,(R.top+R.bottom)/2).map(e=>e.textContent).find(Boolean), 200) + ")");
		};

		document.addEventListener("mousemove", (e) => {
			if (!active) return;
			if (start && (e.buttons & 1)) {
				if (!dragging && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 6) {
					dragging = true;
					box.style.display = tag.style.display = "none";
				}
				if (dragging) {
					const R = rectOf(start, { x: e.clientX, y: e.clientY });
					Object.assign(marq.style, {
						display: "block", left: R.left + "px", top: R.top + "px",
						width: R.right - R.left + "px", height: R.bottom - R.top + "px",
					});
					return;
				}
			}
			const el = document.elementFromPoint(e.clientX, e.clientY);
			if (el && el !== box && el !== tag && el !== marq && el !== target) {
				target = el;
				draw(el);
			}
		}, true);

		const swallow = (e) => {
			if (!active) return;
			e.preventDefault();
			e.stopPropagation();
			e.stopImmediatePropagation();
		};
		["pointerdown", "pointerup"].forEach((t) => document.addEventListener(t, swallow, true));

		document.addEventListener("mousedown", (e) => {
			if (!active) return;
			swallow(e);
			if (e.button === 0) { start = { x: e.clientX, y: e.clientY }; dragging = false; }
		}, true);

		document.addEventListener("mouseup", async (e) => {
			if (!active) return;
			swallow(e);
			if (!dragging) { start = null; return; }
			const R = rectOf(start, { x: e.clientX, y: e.clientY });
			start = null; dragging = false; justDragged = true;
			marq.style.display = "none";
			const text = collectArea(R);
			await copy(text);
			console.log(text);
			const n = (text.match(/\n- /g) || []).length;
			if (e.shiftKey) say(`Copied area: ${n} items`, 1200);
			else { stop(); say(`Copied area: ${n} items`, 1500); }
		}, true);

		document.addEventListener("click", async (e) => {
			if (justDragged) { justDragged = false; e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); return; }
			if (!active) return;
			swallow(e);
			const el = target || e.target;
			const text = collect(el);
			await copy(text);
			console.log(text);
			box.style.borderColor = "#22c55e";
			setTimeout(() => (box.style.borderColor = "#f43f5e"), 300);
			if (e.shiftKey) say("Copied: " + label(el), 1200); // Shift+click = grab several
			else {
				stop();
				say("Copied: " + label(el), 1200);
			}
		}, true);
	});
})();
