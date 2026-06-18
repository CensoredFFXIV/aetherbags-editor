let data = null;
let sortable = null;

async function b64ToJson(str) {
    const bin = atob(str.trim());
    const bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
    const ds = new DecompressionStream("gzip");
    const writer = ds.writable.getWriter();

    writer.write(bytes);
    writer.close();

    const text = await new Response(ds.readable).text();
    return JSON.parse(text);
}

async function jsonToB64(obj) {
    const json = JSON.stringify(obj);
    const bytes = new TextEncoder().encode(json);
    const cs = new CompressionStream("gzip");
    const writer = cs.writable.getWriter();

    writer.write(bytes);
    writer.close();

    const compressed = await new Response(cs.readable).arrayBuffer();
    const bin = String.fromCharCode(...new Uint8Array(compressed));

    return btoa(bin);
}

function escHtml(str) {
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
}

function renderCards(categories) {
    const grid = document.querySelector(".card-grid");

    grid.innerHTML = "";

    if (categories?.length === 0) return;

    categories.forEach(category => {
        const card = document.createElement("div");

        card.className = "category-card";
        card.dataset.id = category.Id;
        card.innerHTML = `
            <div class="card-body">
                <h2 class="card-title">${escHtml(category.Name)}</h2>
                <p>${escHtml(category.Description)}</p>
                <div class="card-actions flex justify-between">
                    <span class="priority-label">Priority: ${category.Priority}</span>
                    <span class="order-label">Order: ${category.Order}</span>
                </div>
            </div>`;

        grid.appendChild(card);
    });

    if (sortable) sortable.destroy();

    sortable = new Sortable(grid, {
        animation: 150,
        ghostClass: "sortable-ghost",
        chosenClass: "sortable-chosen",
        onEnd() { syncOrderFromDom(); }
    });
}

function syncOrderFromDom() {
    if (!data) return;

    document.querySelectorAll(".category-card").forEach((card, idx) => {
        const category = data.Categories.find(c => c.Id === card.dataset.id);

        if (category) {
            category.Order = idx;

            card.querySelector(".order-label").textContent = `Order: ${idx}`;
        }
    });
}

document.getElementById("btn-import").addEventListener("click", async () => {
    const raw = document.getElementById("import-field").value.trim();

    if (!raw) return;

    try {
        let parsed;

        try {
            parsed = await b64ToJson(raw);
        } catch {
            throw new Error("Input must be a valid Base64-encoded gzip string.");
        }

        if (!parsed.Categories || !Array.isArray(parsed.Categories)) {
            throw new Error("No 'Categories' array found in the decoded data.");
        }

        data = parsed;
        data.Categories.sort((a, b) => a.Order - b.Order);

        renderCards(data.Categories);
    } catch(err) {
        throw new Error(err);
    }
});

document.getElementById("btn-export").addEventListener("click", async () => {
    if (!data) return;

    syncOrderFromDom();

    try {
        const b64 = await jsonToB64(data);

        document.getElementById("export-field").value = b64;

        await navigator.clipboard.writeText(b64).catch(() => {});
    } catch (err) {
        throw new Error(err);
    }
});