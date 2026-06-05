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

// --- MOCK LIVE MARKET DATA ---
let cropData = [
    { id: 1, name: 'Wheat', currentPrice: 250, unit: 'USD/ton', history: [240, 245, 250], trend: 'up' },
    { id: 2, name: 'Corn', currentPrice: 180, unit: 'USD/ton', history:  [190, 185, 180], trend: 'down' },
    { id: 3, name: 'Soybeans', currentPrice: 500, unit: 'USD/ton', history: [495, 500, 505], trend: 'stable' },
    { id: 4, name: 'Rice', currentPrice: 400, unit: 'USD/ton', history: [380, 390, 400], trend: 'up' }
];

// Simulate live market fluctuations every 10 seconds
setInterval(() => {
    cropData = cropData.map(crop => {
        const fluctuation = (Math.random() - 0.5) * 10; // Random change between -5 and +5
        const newPrice = Math.max(10, parseFloat((crop.currentPrice + fluctuation).toFixed(2)));
        
        // Update history (keep last 3 prices)
        const newHistory = [...crop.history.slice(1), newPrice];
        
        // Determine trend
        let trend = 'stable';
        if (newPrice > crop.history[crop.history.length - 1]) trend = 'up';
        else if (newPrice < crop.history[crop.history.length - 1]) trend = 'down';

        return { ...crop, currentPrice: newPrice, history: newHistory, trend };
    });
}, 10000);

// --- SCOUT AGENT LOGIC ---
// Analyzes price data and generates actionable alerts for farmers
const scoutAgent = (crops) => {
    return crops.map(crop => {
        const avgPrice = crop.history.reduce((a, b) => a + b, 0) / crop.history.length;
        const priceChangePercent = ((crop.currentPrice - avgPrice) / avgPrice) * 100;
        
        let alert = { level: 'info', message: 'Market is stable. No immediate action required.' };
        
        if (priceChangePercent >= 5) {
            alert = { level: 'success', message: `📈 Price is ${priceChangePercent.toFixed(1)}% above average. Great time to SELL!` };
        } else if (priceChangePercent <= -5) {
            alert = { level: 'danger', message: `📉 Price dropped ${Math.abs(priceChangePercent).toFixed(1)}% below average. Consider HOLDING or waiting.` };
        } else if (priceChangePercent > 0) {
            alert = { level: 'warning', message: `📊 Slight upward trend. Monitor closely.` };
        }

        return { ...crop, agentAlert: alert, avgPrice: avgPrice.toFixed(2) };
    });
};

// --- API ENDPOINTS ---

// Get current prices with Scout Agent analysis
app.get('/api/prices', (req, res) => {
    const analyzedData = scoutAgent(cropData);
    res.json(analyzedData);
});

// Send Email Report
app.post('/api/send-report', async (req, res) => {
    const { email } = req.body;

    if (!email || !email.includes('@')) {
        return res.status(400).json({ success: false, message: 'Invalid email address.' });
    }

    try {
        const analyzedData = scoutAgent(cropData);
        
        // Format data for email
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

        // Configure Nodemailer Transporter
        // NOTE: For Gmail, you MUST use an "App Password", not your regular password.
        // Go to Google Account -> Security -> 2-Step Verification -> App Passwords.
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
        // Fallback for demo purposes if email credentials are not set
        if (error.code === 'EAUTH' || !process.env.EMAIL_USER) {
            return res.json({ 
                success: true, 
                message: 'Demo Mode: Email credentials not configured in .env, but the report was generated successfully on the server.' 
            });
        }
        res.status(500).json({ success: false, message: 'Failed to send email. Please try again later.' });
    }
});

app.listen(PORT, () => {
    console.log(`🚀 Server running at http://localhost:${PORT}`);
});