
const SUPABASE_URL = "GANTI_PROJECT_URL";
const SUPABASE_KEY = "GANTI_PUBLISHABLE_KEY";

const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

const products = [
    {id:1,name:"Kaos Polos",price:75000,emoji:"👕"},
    {id:2,name:"Sepatu Sneakers",price:250000,emoji:"👟"},
    {id:3,name:"Tas Ransel",price:150000,emoji:"🎒"},
    {id:4,name:"Jam Tangan",price:180000,emoji:"⌚"},
    {id:5,name:"Headphone",price:120000,emoji:"🎧"},
    {id:6,name:"Kacamata",price:85000,emoji:"🕶️"},
    {id:7,name:"Topi",price:50000,emoji:"🧢"},
    {id:8,name:"Botol Minum",price:45000,emoji:"🧴"},
    {id:9,name:"Dompet",price:65000,emoji:"👛"},
    {id:10,name:"Keyboard",price:200000,emoji:"⌨️"},
    {id:11,name:"Mouse",price:90000,emoji:"🖱️"},
    {id:12,name:"Buku Catatan",price:30000,emoji:"📒"}
];

let currentUser = null;
let cart = [];

function rupiah(value) {
    return "Rp" + Number(value).toLocaleString("id-ID");
}

function showAuth(type) {
    const login = type === "login";
    document.getElementById("loginForm").classList.toggle("hidden", !login);
    document.getElementById("registerForm").classList.toggle("hidden", login);
    document.getElementById("loginTab").classList.toggle("active", login);
    document.getElementById("registerTab").classList.toggle("active", !login);
    document.getElementById("authMessage").textContent = "";
}

function message(text) {
    document.getElementById("authMessage").textContent = text;
}

async function register(event) {
    event.preventDefault();

    const name = document.getElementById("registerName").value.trim();
    const email = document.getElementById("registerEmail").value.trim();
    const password = document.getElementById("registerPassword").value;

    const { error } = await db.auth.signUp({
        email,
        password,
        options: { data: { full_name: name } }
    });

    if (error) return message(error.message);

    document.getElementById("registerForm").reset();
    message("Pendaftaran berhasil. Periksa email jika verifikasi diaktifkan.");
    showAuth("login");
}

async function login(event) {
    event.preventDefault();

    const email = document.getElementById("loginEmail").value.trim();
    const password = document.getElementById("loginPassword").value;

    const { data, error } = await db.auth.signInWithPassword({
        email,
        password
    });

    if (error) return message(error.message);

    currentUser = data.user;
    await enterShop();
}

async function logout() {
    const { error } = await db.auth.signOut();
    if (error) return alert(error.message);

    currentUser = null;
    cart = [];

    document.getElementById("shopPage").classList.add("hidden");
    document.getElementById("authPage").classList.remove("hidden");
    showAuth("login");
}

async function enterShop() {
    document.getElementById("authPage").classList.add("hidden");
    document.getElementById("shopPage").classList.remove("hidden");

    document.getElementById("accountName").textContent =
        "Halo, " + (currentUser.user_metadata.full_name || currentUser.email);

    cart = [];
    renderProducts();
    updateCart();
    await loadOrders();
}

function renderProducts() {
    const keyword = document.getElementById("searchInput").value.toLowerCase();
    const filtered = products.filter(p => p.name.toLowerCase().includes(keyword));

    document.getElementById("productList").innerHTML = filtered.map(p => `
        <div class="product-card">
            <div class="product-image">${p.emoji}</div>
            <h3>${p.name}</h3>
            <p class="product-price">${rupiah(p.price)}</p>
            <button onclick="addToCart(${p.id})">Tambah ke Keranjang</button>
        </div>
    `).join("") || "<p>Produk tidak ditemukan.</p>";
}

function addToCart(id) {
    const product = products.find(p => p.id === id);
    const item = cart.find(p => p.id === id);

    if (item) item.quantity++;
    else cart.push({...product, quantity:1});

    updateCart();
}

function updateCart() {
    document.getElementById("cartCount").textContent =
        cart.reduce((sum,p) => sum + p.quantity, 0);

    document.getElementById("cartTotal").textContent =
        rupiah(cart.reduce((sum,p) => sum + p.price*p.quantity, 0));

    document.getElementById("cartItems").innerHTML = cart.length
        ? cart.map(p => `
            <div class="cart-item">
                <div>${p.emoji} ${p.name}<br>${rupiah(p.price*p.quantity)}</div>
                <div>
                    <button onclick="changeQuantity(${p.id},-1)">−</button>
                    ${p.quantity}
                    <button onclick="changeQuantity(${p.id},1)">+</button>
                    <button onclick="removeItem(${p.id})">Hapus</button>
                </div>
            </div>
        `).join("")
        : "<p>Keranjang masih kosong.</p>";
}

function changeQuantity(id, amount) {
    const item = cart.find(p => p.id === id);
    if (!item) return;
    item.quantity += amount;
    if (item.quantity <= 0) removeItem(id);
    else updateCart();
}

function removeItem(id) {
    cart = cart.filter(p => p.id !== id);
    updateCart();
}

function toggleCart() {
    document.getElementById("cartOverlay").classList.toggle("hidden");
}

function closeCart(event) {
    if (event.target.id === "cartOverlay") toggleCart();
}

function openCheckout() {
    if (!cart.length) return alert("Keranjang masih kosong.");

    document.getElementById("cartOverlay").classList.add("hidden");
    document.getElementById("checkoutOverlay").classList.remove("hidden");

    document.getElementById("buyerName").value =
        currentUser.user_metadata.full_name || "";
    document.getElementById("checkoutSummary").textContent =
        "Total: " + rupiah(cart.reduce((s,p) => s+p.price*p.quantity,0));
}

function closeCheckout() {
    document.getElementById("checkoutOverlay").classList.add("hidden");
}

async function checkout(event) {
    event.preventDefault();
    if (!cart.length) return;

    const total = cart.reduce((s,p) => s+p.price*p.quantity,0);

    const order = {
        user_id: currentUser.id,
        buyer_name: document.getElementById("buyerName").value.trim(),
        phone: document.getElementById("buyerPhone").value.trim(),
        address: document.getElementById("buyerAddress").value.trim(),
        payment_method: document.getElementById("paymentMethod").value,
        items: cart.map(({id,name,price,quantity}) => ({id,name,price,quantity})),
        total,
        status: "Pesanan dibuat"
    };

    const { error } = await db.from("orders").insert(order);

    if (error) {
        alert("Pesanan gagal disimpan: " + error.message);
        return;
    }

    cart = [];
    updateCart();
    document.getElementById("checkoutForm").reset();
    closeCheckout();

    alert("Pesanan berhasil dibuat!");
    await loadOrders();
}

async function loadOrders() {
    const { data, error } = await db
        .from("orders")
        .select("*")
        .order("created_at", {ascending:false});

    if (error) {
        console.error(error.message);
        return;
    }

    const container = document.getElementById("ordersList");

    if (!data.length) {
        container.innerHTML = "<p>Belum ada pesanan.</p>";
        return;
    }

    container.innerHTML = data.map(order => `
        <div class="order-card">
            <strong>Pesanan #${order.id}</strong>
            <p>Tanggal: ${new Date(order.created_at).toLocaleString("id-ID")}</p>
            <p>Penerima: ${order.buyer_name}</p>
            <p>Alamat: ${order.address}</p>
            <p>Pembayaran: ${order.payment_method}</p>
            <p>Status: ${order.status}</p>
            <p><strong>Total: ${rupiah(order.total)}</strong></p>
            <p>Produk: ${order.items.map(p => `${p.name} (${p.quantity})`).join(", ")}</p>
        </div>
    `).join("");
}

async function showOrders() {
    await loadOrders();
    document.getElementById("ordersOverlay").classList.remove("hidden");
}

function hideOrders() {
    document.getElementById("ordersOverlay").classList.add("hidden");
}

function closeOrders(event) {
    if (event.target.id === "ordersOverlay") hideOrders();
}

document.getElementById("loginForm").addEventListener("submit", login);
document.getElementById("registerForm").addEventListener("submit", register);
document.getElementById("checkoutForm").addEventListener("submit", checkout);

async function init() {
    const { data, error } = await db.auth.getSession();

    if (error) {
        message(error.message);
        return;
    }

    if (data.session) {
        currentUser = data.session.user;
        await enterShop();
    }
}

init();
