// Fetch and display prices on load
document.addEventListener('DOMContentLoaded', () => {
    fetchPrices();
});

async function fetchPrices() {
    const tbody = document.getElementById('priceTableBody');
    tbody.innerHTML = '<tr><td colspan="5" class="text-center py-4"><div class="spinner-border text-success" role="status"></div><br>Loading market data...</td></tr>';

    try {
        const response = await fetch('/api/prices');
        const data = await response.json();
        renderTable(data);
    } catch (error) {
        console.error('Error fetching prices:', error);
        tbody.innerHTML = '<tr><td colspan="5" class="text-center py-4 text-danger">Failed to load market data. Please refresh.</td></tr>';
    }
}

function renderTable(data) {
    const tbody = document.getElementById('priceTableBody');
    tbody.innerHTML = '';

    data.forEach(crop => {
        // Determine trend icon and class
        let trendIcon = '<i class="bi bi-dash-circle"></i> Stable';
        let trendClass = 'trend-stable';
        if (crop.trend === 'up') {
            trendIcon = '<i class="bi bi-arrow-up-circle"></i> Rising';
            trendClass = 'trend-up';
        } else if (crop.trend === 'down') {
            trendIcon = '<i class="bi bi-arrow-down-circle"></i> Falling';
            trendClass = 'trend-down';
        }

        // Determine alert badge class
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

// Handle Email Form Submission
document.getElementById('emailForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const email = document.getElementById('farmerEmail').value;
    const sendBtn = document.getElementById('sendBtn');
    const btnText = document.getElementById('btnText');
    const btnSpinner = document.getElementById('btnSpinner');
    const statusDiv = document.getElementById('emailStatus');

    // UI Loading State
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
            document.getElementById('farmerEmail').value = ''; // Clear input
        } else {
            statusDiv.textContent = `❌ ${result.message}`;
            statusDiv.classList.add('text-danger');
        }
    } catch (error) {
        statusDiv.textContent = '❌ Network error. Please try again.';
        statusDiv.classList.add('text-danger');
    } finally {
        // Reset UI
        sendBtn.disabled = false;
        btnText.textContent = 'Send Report';
        btnSpinner.classList.add('d-none');
    }
});