import dotenv from 'dotenv';
dotenv.config();
import express from 'express';
import cors from 'cors';
import nodemailer from 'nodemailer';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// --- MOCK LIVE MARKET DATA (Updated with KSh and more variety) ---
let cropData = [
    { id: 1, name: 'Maize', currentPrice: 45, unit: 'KSh/kg', history: [42, 43, 45], trend: 'up' },
    { id: 2, name: 'Beans', currentPrice: 120, unit: 'KSh/kg', history: [125, 122, 120], trend: 'down' },
    { id: 3, name: 'Potatoes', currentPrice: 60, unit: 'KSh/kg', history: [58, 59, 60], trend: 'up' },
    { id: 4, name: 'Tomatoes', currentPrice: 80, unit: 'KSh/kg', history: [90, 85, 80], trend: 'down' },
    { id: 5, name: 'Onions', currentPrice: 110, unit: 'KSh/kg', history: [105, 108, 110], trend: 'up' },
    { id: 6, name: 'Tea', currentPrice: 65, unit: 'KSh/kg', history: [64, 64, 65], trend: 'stable' },
    { id: 7, name: 'Coffee', currentPrice: 350, unit: 'KSh/kg', history: [340, 345, 350], trend: 'up' }
];

// Simulate live market fluctuations every 10 seconds
setInterval(() => {
    cropData = cropData.map(crop => {
        const fluctuation = (Math.random() - 0.5) * 5; // Smaller fluctuation for KSh
        const newPrice = Math.max(10, parseFloat((crop.currentPrice + fluctuation).toFixed(2)));
        const newHistory = [...crop.history.slice(1), newPrice];
        
        let trend = 'stable';
        if (newPrice > crop.history[crop.history.length - 1]) trend = 'up';
        else if (newPrice < crop.history[crop.history.length - 1]) trend = 'down';

        return { ...crop, currentPrice: newPrice, history: newHistory, trend };
    });
}, 10000);

// --- SCOUT AGENT LOGIC ---
const scoutAgent = (crops) => {
    return crops.map(crop => {
        const avgPrice = crop.history.reduce((a, b) => a + b, 0) / crop.history.length;
        const priceChangePercent = ((crop.currentPrice - avgPrice) / avgPrice) * 100;
        let alert = { level: 'info', message: 'Market is stable. No immediate action required.' };
        
        if (priceChangePercent >= 5) {
            alert = { level: 'success', message: `📈 Price is ${priceChangePercent.toFixed(1)}% above average. Great time to SELL!` };
        } else if (priceChangePercent <= -5) {
            alert = { level: 'danger', message: `📉 Price dropped ${Math.abs(priceChangePercent).toFixed(1)}% below average. Consider HOLDING.` };
        } else if (priceChangePercent > 0) {
            alert = { level: 'warning', message: `📊 Slight upward trend. Monitor closely.` };
        }

        return { ...crop, agentAlert: alert, avgPrice: avgPrice.toFixed(2) };
    });
};

// --- API ENDPOINTS ---
app.get('/api/prices', (req, res) => {
    const analyzedData = scoutAgent(cropData);
    res.json(analyzedData);
});

app.post('/api/send-report', async (req, res) => {
    const { email } = req.body;
    if (!email || !email.includes('@')) {
        return res.status(400).json({ success: false, message: 'Invalid email address.' });
    }

    try {
        const analyzedData = scoutAgent(cropData);
        let emailBody = `<h2>🌾 Crop Price Watcher - Market Report</h2>`;
        emailBody += `<p>Hello Farmer, here is your latest market analysis from our Scout Agent:</p>`;
        emailBody += `<table border="1" cellpadding="8" style="border-collapse: collapse; width: 100%;">`;
        emailBody += `<tr><th>Crop</th><th>Current Price</th><th>Average Price</th><th>Scout Agent Alert</th></tr>`;
        
        analyzedData.forEach(crop => {
            const color = crop.agentAlert.level === 'success' ? 'green' : crop.agentAlert.level === 'danger' ? 'red' : 'orange';
            emailBody += `
                <tr>
                    <td><strong>${crop.name}</strong></td>
                    <td>${crop.currentPrice} ${crop.unit}</td>
                    <td>${crop.avgPrice} ${crop.unit}</td>
                    <td style="color: ${color}; font-weight: bold;">${crop.agentAlert.message}</td>
                </tr>
            `;
        });
        emailBody += `</table><br><p>Best regards,<br><strong>Crop-Price Watcher Team</strong></p>`;

        const transporter = nodemailer.createTransport({
            service: 'gmail',
            auth: {
                user: process.env.EMAIL_USER,
                pass: process.env.EMAIL_PASS
            }
        });

        const mailOptions = {
            from: `"Crop-Price Watcher" <${process.env.EMAIL_USER}>`,
            to: email,
            subject: '🌾 Your Daily Crop Market Report & Scout Agent Alerts',
            html: emailBody
        };

        await transporter.sendMail(mailOptions);
        res.json({ success: true, message: 'Report sent successfully to your email!' });

    } catch (error) {
        console.error('Email error:', error);
        if (error.code === 'EAUTH' || !process.env.EMAIL_USER) {
            return res.json({ 
                success: true, 
                message: 'Demo Mode: Email credentials not configured, but report generated successfully on server.' 
            });
        }
        res.status(500).json({ success: false, message: 'Failed to send email. Please try again later.' });
    }
});

app.listen(PORT, () => {
    console.log(`🚀 Server running at http://localhost:${PORT}`);
});