const API_URL = 'http://localhost:3000/api';
let items = [];
let settings = {};
let currentItemRows = [];

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    loadSettings();
    loadItems();
    generateInvoiceNumber();
    addItemRow(); // Add first row
    document.getElementById('invoice-date').valueAsDate = new Date();
});

// Navigation
function showSection(section) {
    document.getElementById('invoice-section').classList.add('hidden');
    document.getElementById('items-section').classList.add('hidden');
    document.getElementById('settings-section').classList.add('hidden');
    
    document.getElementById(`${section}-section`).classList.remove('hidden');
    
    if (section === 'items') loadItemsList();
    if (section === 'settings') loadSettingsForm();
}

// Settings Functions
async function loadSettings() {
    try {
        const response = await fetch(`${API_URL}/settings`);
        settings = await response.json();
    } catch (error) {
        console.error('Error loading settings:', error);
    }
}

function loadSettingsForm() {
    document.getElementById('setting-shop-name').value = settings.shop_name || '';
    document.getElementById('setting-shop-address').value = settings.shop_address || '';
    document.getElementById('setting-shop-phone').value = settings.shop_phone || '';
    document.getElementById('setting-shop-email').value = settings.shop_email || '';
    document.getElementById('setting-shop-gst').value = settings.shop_gst || '';
    document.getElementById('setting-invoice-prefix').value = settings.invoice_prefix || 'INV';
    document.getElementById('setting-currency').value = settings.currency_symbol || '₹';
}

async function saveSettings() {
    try {
        await fetch(`${API_URL}/settings`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                shop_name: document.getElementById('setting-shop-name').value,
                shop_address: document.getElementById('setting-shop-address').value,
                shop_phone: document.getElementById('setting-shop-phone').value,
                shop_email: document.getElementById('setting-shop-email').value,
                shop_gst: document.getElementById('setting-shop-gst').value,
                invoice_prefix: document.getElementById('setting-invoice-prefix').value,
                currency_symbol: document.getElementById('setting-currency').value
            })
        });
        alert('Settings saved successfully!');
        loadSettings();
    } catch (error) {
        alert('Error saving settings');
    }
}

// Items Functions
async function loadItems() {
    try {
        const response = await fetch(`${API_URL}/items`);
        items = await response.json();
    } catch (error) {
        console.error('Error loading items:', error);
    }
}

async function loadItemsList() {
    const tbody = document.getElementById('items-list-body');
    tbody.innerHTML = '';
    
    items.forEach(item => {
        const row = `
            <tr class="border-b">
                <td class="px-6 py-4">${item.id}</td>
                <td class="px-6 py-4 font-medium">${item.name}</td>
                <td class="px-6 py-4">${settings.currency_symbol || '₹'}${parseFloat(item.price).toFixed(2)}</td>
                <td class="px-6 py-4">${item.unit}</td>
                <td class="px-6 py-4">${item.category || '-'}</td>
                <td class="px-6 py-4 space-x-2">
                    <button onclick="editItem(${item.id})" class="text-blue-600 hover:text-blue-800">Edit</button>
                    <button onclick="deleteItem(${item.id})" class="text-red-600 hover:text-red-800">Delete</button>
                </td>
            </tr>
        `;
        tbody.innerHTML += row;
    });
}

function showAddItemModal() {
    document.getElementById('modal-title').textContent = 'Add New Item';
    document.getElementById('item-id').value = '';
    document.getElementById('item-name').value = '';
    document.getElementById('item-price').value = '';
    document.getElementById('item-unit').value = 'kg';
    document.getElementById('item-category').value = '';
    document.getElementById('item-modal').classList.remove('hidden');
}

function closeItemModal() {
    document.getElementById('item-modal').classList.add('hidden');
}

async function saveItem() {
    const id = document.getElementById('item-id').value;
    const data = {
        name: document.getElementById('item-name').value,
        price: parseFloat(document.getElementById('item-price').value),
        unit: document.getElementById('item-unit').value,
        category: document.getElementById('item-category').value
    };
    
    try {
        if (id) {
            await fetch(`${API_URL}/items/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data)
            });
        } else {
            await fetch(`${API_URL}/items`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data)
            });
        }
        
        closeItemModal();
        loadItems();
        loadItemsList();
    } catch (error) {
        alert('Error saving item');
    }
}

function editItem(id) {
    const item = items.find(i => i.id === id);
    if (item) {
        document.getElementById('modal-title').textContent = 'Edit Item';
        document.getElementById('item-id').value = item.id;
        document.getElementById('item-name').value = item.name;
        document.getElementById('item-price').value = item.price;
        document.getElementById('item-unit').value = item.unit;
        document.getElementById('item-category').value = item.category || '';
        document.getElementById('item-modal').classList.remove('hidden');
    }
}

async function deleteItem(id) {
    if (confirm('Are you sure you want to delete this item?')) {
        try {
            await fetch(`${API_URL}/items/${id}`, { method: 'DELETE' });
            loadItems();
            loadItemsList();
        } catch (error) {
            alert('Error deleting item');
        }
    }
}

// Invoice Functions
async function generateInvoiceNumber() {
    try {
        const response = await fetch(`${API_URL}/invoices/next-number`);
        const data = await response.json();
        document.getElementById('invoice-number').value = data.invoice_number;
    } catch (error) {
        console.error('Error generating invoice number:', error);
    }
}

function addItemRow() {
    const rowId = Date.now();
    const row = {
        id: rowId,
        item: null,
        quantity: 1,
        price: 0,
        total: 0
    };
    currentItemRows.push(row);
    renderItemsTable();
}

function removeItemRow(rowId) {
    currentItemRows = currentItemRows.filter(r => r.id !== rowId);
    renderItemsTable();
    calculateTotals();
}

function updateItemRow(rowId, field, value) {
    const row = currentItemRows.find(r => r.id === rowId);
    if (row) {
        if (field === 'item') {
            const item = items.find(i => i.id === parseInt(value));
            if (item) {
                row.item = item;
                row.price = item.price;
            }
        } else {
            row[field] = parseFloat(value) || 0;
        }
        row.total = row.quantity * row.price;
        renderItemsTable();
        calculateTotals();
    }
}

function renderItemsTable() {
    const tbody = document.getElementById('items-table-body');
    tbody.innerHTML = '';
    
    currentItemRows.forEach(row => {
        const options = items.map(item => 
            `<option value="${item.id}" ${row.item && row.item.id === item.id ? 'selected' : ''}>${item.name}</option>`
        ).join('');
        
        const tr = document.createElement('tr');
        tr.className = 'border-b hover:bg-gray-50';
        tr.innerHTML = `
            <td class="px-4 py-3">
                <select onchange="updateItemRow(${row.id}, 'item', this.value)" class="w-full px-3 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-purple-500">
                    <option value="">Select Item</option>
                    ${options}
                </select>
            </td>
            <td class="px-4 py-3">
                <input type="number" value="${row.quantity}" min="0.01" step="0.01" 
                    onchange="updateItemRow(${row.id}, 'quantity', this.value)"
                    class="w-24 px-3 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-purple-500">
            </td>
            <td class="px-4 py-3">
                <input type="number" value="${row.price.toFixed(2)}" min="0" step="0.01" readonly
                    class="w-32 px-3 py-2 border border-gray-300 rounded bg-gray-50">
            </td>
            <td class="px-4 py-3 font-semibold">
                ${(settings.currency_symbol || '₹')}${row.total.toFixed(2)}
            </td>
            <td class="px-4 py-3">
                <button onclick="removeItemRow(${row.id})" class="text-red-600 hover:text-red-800">
                    <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg>
                </button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

function calculateTotals() {
    const subtotal = currentItemRows.reduce((sum, row) => sum + row.total, 0);
    const taxRate = parseFloat(document.getElementById('tax-rate').value) || 0;
    const taxAmount = (subtotal * taxRate) / 100;
    const total = subtotal + taxAmount;
    
    document.getElementById('subtotal').textContent = `${settings.currency_symbol || '₹'}${subtotal.toFixed(2)}`;
    document.getElementById('tax-amount').textContent = `${settings.currency_symbol || '₹'}${taxAmount.toFixed(2)}`;
    document.getElementById('total-amount').textContent = `${settings.currency_symbol || '₹'}${total.toFixed(2)}`;
    
    return { subtotal, taxRate, taxAmount, total };
}

async function saveInvoice() {
    const customerName = document.getElementById('customer-name').value;
    if (!customerName) {
        alert('Please enter customer name');
        return;
    }
    
    const invoiceData = {
        invoice_number: document.getElementById('invoice-number').value,
        customer_name: customerName,
        customer_phone: document.getElementById('customer-phone').value,
        customer_address: document.getElementById('customer-address').value,
        place: document.getElementById('invoice-place').value,
        items: currentItemRows.filter(r => r.item),
        ...calculateTotals()
    };
    
    try {
        await fetch(`${API_URL}/invoices`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(invoiceData)
        });
        alert('Invoice saved successfully!');
        generateInvoiceNumber();
    } catch (error) {
        alert('Error saving invoice');
    }
}

function printInvoice() {
    const customerName = document.getElementById('customer-name').value;
    if (!customerName) {
        alert('Please enter customer name');
        return;
    }
    
    const printDiv = document.getElementById('print-invoice');
    const totals = calculateTotals();
    const date = document.getElementById('invoice-date').value;
    const invoiceNumber = document.getElementById('invoice-number').value;
    
    const itemsHTML = currentItemRows.filter(r => r.item).map(row => `
        <tr>
            <td class="py-2 border-b">${row.item.name}</td>
            <td class="py-2 border-b text-center">${row.quantity} ${row.item.unit}</td>
            <td class="py-2 border-b text-right">${settings.currency_symbol || '₹'}${row.price.toFixed(2)}</td>
            <td class="py-2 border-b text-right">${settings.currency_symbol || '₹'}${row.total.toFixed(2)}</td>
        </tr>
    `).join('');
    
    printDiv.innerHTML = `
        <div class="border-2 border-gray-800 p-8">
            <!-- Header -->
            <div class="text-center mb-8 border-b-2 border-gray-800 pb-4">
                <h1 class="text-3xl font-bold mb-2">${settings.shop_name || 'Your Shop Name'}</h1>
                <p class="text-gray-600">${settings.shop_address || ''}</p>
                <p class="text-gray-600">Phone: ${settings.shop_phone || ''}</p>
                ${settings.shop_gst ? `<p class="text-gray-600">GST: ${settings.shop_gst}</p>` : ''}
            </div>
            
            <!-- Invoice Info -->
            <div class="flex justify-between mb-8">
                <div>
                    <h2 class="font-bold text-lg mb-2">Bill To:</h2>
                    <p class="font-semibold">${customerName}</p>
                    <p>${document.getElementById('customer-address').value || ''}</p>
                    <p>Phone: ${document.getElementById('customer-phone').value || ''}</p>
                </div>
                <div class="text-right">
                    <p class="font-bold text-lg">INVOICE</p>
                    <p>Invoice #: ${invoiceNumber}</p>
                    <p>Date: ${new Date(date).toLocaleDateString()}</p>
                    <p>Place: ${document.getElementById('invoice-place').value || ''}</p>
                </div>
            </div>
            
            <!-- Items Table -->
            <table class="w-full mb-8">
                <thead class="bg-gray-100">
                    <tr>
                        <th class="py-2 text-left font-bold">Item</th>
                        <th class="py-2 text-center font-bold">Qty</th>
                        <th class="py-2 text-right font-bold">Price</th>
                        <th class="py-2 text-right font-bold">Amount</th>
                    </tr>
                </thead>
                <tbody>
                    ${itemsHTML}
                </tbody>
            </table>
            
            <!-- Totals -->
            <div class="flex justify-end">
                <div class="w-64 space-y-2">
                    <div class="flex justify-between py-1">
                        <span>Subtotal:</span>
                        <span class="font-semibold">${settings.currency_symbol || '₹'}${totals.subtotal.toFixed(2)}</span>
                    </div>
                    ${totals.taxRate > 0 ? `
                    <div class="flex justify-between py-1">
                        <span>Tax (${totals.taxRate}%):</span>
                        <span class="font-semibold">${settings.currency_symbol || '₹'}${totals.taxAmount.toFixed(2)}</span>
                    </div>
                    ` : ''}
                    <div class="flex justify-between py-2 border-t-2 border-gray-800 font-bold text-lg">
                        <span>Total:</span>
                        <span>${settings.currency_symbol || '₹'}${totals.total.toFixed(2)}</span>
                    </div>
                </div>
            </div>
            
            <!-- Footer -->
            <div class="mt-12 pt-4 border-t border-gray-400 text-center text-sm text-gray-600">
                <p>Thank you for your business!</p>
                ${settings.shop_email ? `<p>Email: ${settings.shop_email}</p>` : ''}
            </div>
        </div>
    `;
    
    // Show print view and print
    window.print();
}

function resetForm() {
    if (confirm('Are you sure you want to reset the form?')) {
        currentItemRows = [];
        addItemRow();
        document.getElementById('customer-name').value = '';
        document.getElementById('customer-phone').value = '';
        document.getElementById('customer-address').value = '';
        document.getElementById('invoice-place').value = '';
        document.getElementById('tax-rate').value = '0';
        generateInvoiceNumber();
        calculateTotals();
    }
}