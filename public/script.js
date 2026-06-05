// Global variables to store data and chart instance
let allCropData = [];
let priceChart = null;

// Fetch and display prices on load
document.addEventListener('DOMContentLoaded', () => {
    fetchPrices();
});

async function fetchPrices() {
    const tbody = document.getElementById('priceTableBody');
    
    // Show Skeleton Loader
    tbody.innerHTML = `
        <tr class="skeleton-row"><td><div class="skeleton skeleton-text"></div></td><td><div class="skeleton skeleton-text-short"></div></td><td><div class="skeleton skeleton-text-short"></div></td><td><div class="skeleton skeleton-text-short"></div></td><td><div class="skeleton skeleton-text"></div></td></tr>
        <tr class="skeleton-row"><td><div class="skeleton skeleton-text"></div></td><td><div class="skeleton skeleton-text-short"></div></td><td><div class="skeleton skeleton-text-short"></div></td><td><div class="skeleton skeleton-text-short"></div></td><td><div class="skeleton skeleton-text"></div></td></tr>
        <tr class="skeleton-row"><td><div class="skeleton skeleton-text"></div></td><td><div class="skeleton skeleton-text-short"></div></td><td><div class="skeleton skeleton-text-short"></div></td><td><div class="skeleton skeleton-text-short"></div></td><td><div class="skeleton skeleton-text"></div></td></tr>
    `;

    try {
        const response = await fetch('/api/prices');
        const data = await response.json();
        
        allCropData = data; // Store globally for filtering
        renderTable(allCropData);
        updateChart(allCropData);
        updateTimestamp();
    } catch (error) {
        console.error('Error fetching prices:', error);
        tbody.innerHTML = '<tr><td colspan="5" class="text-center py-4 text-danger">Failed to load market data. Please refresh.</td></tr>';
    }
}

function renderTable(data) {
    const tbody = document.getElementById('priceTableBody');
    tbody.innerHTML = '';

    if (data.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="text-center py-4 text-muted">No crops match your search.</td></tr>';
        return;
    }

    data.forEach(crop => {
        let trendIcon = '<i class="bi bi-dash-circle"></i> Stable';
        let trendClass = 'trend-stable';
        if (crop.trend === 'up') {
            trendIcon = '<i class="bi bi-arrow-up-circle"></i> Rising';
            trendClass = 'trend-up';
        } else if (crop.trend === 'down') {
            trendIcon = '<i class="bi bi-arrow-down-circle"></i> Falling';
            trendClass = 'trend-down';
        }

        let alertClass = 'alert-info-bg';
        if (crop.agentAlert.level === 'success') alertClass = 'alert-success-bg';
        if (crop.agentAlert.level === 'danger') alertClass = 'alert-danger-bg';
        if (crop.agentAlert.level === 'warning') alertClass = 'alert-warning-bg';

        const row = `
            <tr>
                <td class="ps-4 fw-bold">${crop.name}</td>
                <td class="fw-bold text-primary">${crop.currentPrice} <small class="text-muted">${crop.unit}</small></td>
                <td>${crop.avgPrice} <small class="text-muted">${crop.unit}</small></td>
                <td class="${trendClass}">${trendIcon}</td>
                <td class="pe-4">
                    <span class="alert-badge ${alertClass}">
                        ${crop.agentAlert.message}
                    </span>
                </td>
            </tr>
        `;
        tbody.innerHTML += row;
    });
}

// --- NEW FEATURES ---

// 1. Manual Refresh Button
document.getElementById('refreshBtn').addEventListener('click', () => {
    fetchPrices();
});

// 2. Search/Filter Crops
document.getElementById('searchInput').addEventListener('input', (e) => {
    const searchTerm = e.target.value.toLowerCase();
    const filteredData = allCropData.filter(crop => crop.name.toLowerCase().includes(searchTerm));
    renderTable(filteredData);
});

// 3. Last Updated Timestamp
function updateTimestamp() {
    const now = new Date();
    const timeString = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    document.getElementById('lastUpdated').textContent = `Last updated: ${timeString}`;
}

// 4. Chart.js Integration
function updateChart(data) {
    const ctx = document.getElementById('priceChart').getContext('2d');
    const labels = data.map(crop => crop.name);
    const currentPrices = data.map(crop => crop.currentPrice);
    const avgPrices = data.map(crop => parseFloat(crop.avgPrice));

    if (priceChart) {
        // Update existing chart
        priceChart.data.labels = labels;
        priceChart.data.datasets[0].data = currentPrices;
        priceChart.data.datasets[1].data = avgPrices;
        priceChart.update();
    } else {
        // Initialize new chart
        priceChart = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [
                    {
                        label: 'Current Price',
                        data: currentPrices,
                        backgroundColor: 'rgba(25, 135, 84, 0.7)',
                        borderColor: 'rgba(25, 135, 84, 1)',
                        borderWidth: 1
                    },
                    {
                        label: 'Average Price',
                        data: avgPrices,
                        backgroundColor: 'rgba(255, 193, 7, 0.7)',
                        borderColor: 'rgba(255, 193, 7, 1)',
                        borderWidth: 1
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                return context.dataset.label + ': KSh ' + context.parsed.y + '/kg';
                            }
                        }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        title: {
                            display: true,
                            text: 'Price (KSh/kg)'
                        }
                    }
                }
            }
        });
    }
}

// Handle Email Form Submission (Unchanged logic, just kept for completeness)
document.getElementById('emailForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('farmerEmail').value;
    const sendBtn = document.getElementById('sendBtn');
    const btnText = document.getElementById('btnText');
    const btnSpinner = document.getElementById('btnSpinner');
    const statusDiv = document.getElementById('emailStatus');

    sendBtn.disabled = true;
    btnText.textContent = 'Sending...';
    btnSpinner.classList.remove('d-none');
    statusDiv.textContent = '';
    statusDiv.className = 'mt-3 fw-bold';

    try {
        const response = await fetch('/api/send-report', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email })
        });

        const result = await response.json();

        if (result.success) {
            statusDiv.textContent = `✅ ${result.message}`;
            statusDiv.classList.add('text-success');
            document.getElementById('farmerEmail').value = '';
        } else {
            statusDiv.textContent = `❌ ${result.message}`;
            statusDiv.classList.add('text-danger');
        }
    } catch (error) {
        statusDiv.textContent = '❌ Network error. Please try again.';
        statusDiv.classList.add('text-danger');
    } finally {
        sendBtn.disabled = false;
        btnText.textContent = 'Send Report';
        btnSpinner.classList.add('d-none');
    }
});