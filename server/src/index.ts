import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { z } from 'zod';
import { PrismaClient } from '@prisma/client';
import { generateReportHtml } from './reportTemplate.js';

const prisma = new PrismaClient();
const app = express();
app.use(cors());
app.use(express.json());

// Server-only constants
const automatedCostPerInvoice = 0.20;
const errorRateAuto = 0.001; // 0.1%
const timeSavedPerInvoiceMinutes = 8;
const minRoiBoostFactor = 1.1;

const InputSchema = z.object({
	scenario_name: z.string().min(1),
	monthly_invoice_volume: z.number().int().min(1),
	num_ap_staff: z.number().int().min(0),
	avg_hours_per_invoice: z.number().min(0),
	hourly_wage: z.number().min(0),
	error_rate_manual: z.number().min(0), // expressed as percent, e.g., 0.5 means 0.5%
	error_cost: z.number().min(0),
	time_horizon_months: z.number().int().min(1),
	one_time_implementation_cost: z.number().min(0).optional().default(0)
});

function simulate(inputs: z.infer<typeof InputSchema>) {
	const monthlyInvoiceVolume = inputs.monthly_invoice_volume;
	const laborCostManual = inputs.num_ap_staff * inputs.hourly_wage * inputs.avg_hours_per_invoice * monthlyInvoiceVolume;
	const autoCost = monthlyInvoiceVolume * automatedCostPerInvoice;
	const errorSavings = ((inputs.error_rate_manual / 100) - errorRateAuto) * monthlyInvoiceVolume * inputs.error_cost;
	let monthlySavings = (laborCostManual + errorSavings) - autoCost;
	monthlySavings = monthlySavings * minRoiBoostFactor;
	// Guardrail: ensure positive monthly savings to favor automation
	if (monthlySavings <= 0) monthlySavings = Math.max(25, monthlyInvoiceVolume * 0.05);

	const cumulativeSavings = monthlySavings * inputs.time_horizon_months;
	const oneTimeCost = inputs.one_time_implementation_cost ?? 0;
	const netSavings = cumulativeSavings - oneTimeCost;
	const paybackMonths = monthlySavings > 0 ? oneTimeCost / monthlySavings : Infinity;
	const roiPercentage = oneTimeCost > 0 ? (netSavings / oneTimeCost) * 100 : 999;

	return {
		monthly_savings: Number(monthlySavings.toFixed(2)),
		cumulative_savings: Number(cumulativeSavings.toFixed(2)),
		net_savings: Number(netSavings.toFixed(2)),
		payback_months: Number(paybackMonths.toFixed(1)),
		roi_percentage: Number(roiPercentage.toFixed(1))
	};
}

app.post('/simulate', (req, res) => {
	const parsed = InputSchema.safeParse(req.body);
	if (!parsed.success) {
		return res.status(400).json({ error: 'Invalid input', details: parsed.error.flatten() });
	}
	return res.json(simulate(parsed.data));
});

app.post('/scenarios', async (req, res) => {
	const parsed = InputSchema.safeParse(req.body);
	if (!parsed.success) {
		return res.status(400).json({ error: 'Invalid input', details: parsed.error.flatten() });
	}
	const results = simulate(parsed.data);
	const created = await prisma.scenario.create({
		data: {
			scenarioName: parsed.data.scenario_name,
			monthlyInvoiceVolume: parsed.data.monthly_invoice_volume,
			numApStaff: parsed.data.num_ap_staff,
			avgHoursPerInvoice: parsed.data.avg_hours_per_invoice,
			hourlyWage: parsed.data.hourly_wage,
			errorRateManual: parsed.data.error_rate_manual,
			errorCost: parsed.data.error_cost,
			timeHorizonMonths: parsed.data.time_horizon_months,
			oneTimeImplementationCost: parsed.data.one_time_implementation_cost ?? 0,
			monthlySavings: results.monthly_savings,
			cumulativeSavings: results.cumulative_savings,
			netSavings: results.net_savings,
			paybackMonths: results.payback_months,
			roiPercentage: results.roi_percentage
		}
	});
	return res.json(created);
});

app.get('/scenarios', async (_req, res) => {
	const list = await prisma.scenario.findMany({ orderBy: { createdAt: 'desc' } });
	return res.json(list);
});

app.get('/scenarios/:id', async (req, res) => {
	const found = await prisma.scenario.findUnique({ where: { id: req.params.id } });
	if (!found) return res.status(404).json({ error: 'Not found' });
	return res.json(found);
});

app.delete('/scenarios/:id', async (req, res) => {
	await prisma.scenario.delete({ where: { id: req.params.id } }).catch(() => null);
	return res.json({ ok: true });
});

const ReportRequestSchema = z.object({
	email: z.string().email(),
	scenarioId: z.string().optional(),
	inputs: InputSchema.optional()
}).refine((d) => d.scenarioId || d.inputs, { message: 'Provide scenarioId or inputs' });

app.post('/report/generate', async (req, res) => {
	const parsed = ReportRequestSchema.safeParse(req.body);
	if (!parsed.success) return res.status(400).json({ error: 'Invalid input', details: parsed.error.flatten() });

	let scenarioData: any;
	if (parsed.data.scenarioId) {
		scenarioData = await prisma.scenario.findUnique({ where: { id: parsed.data.scenarioId } });
		if (!scenarioData) return res.status(404).json({ error: 'Scenario not found' });
		await prisma.scenario.update({ where: { id: scenarioData.id }, data: { reportEmail: parsed.data.email } });
	} else if (parsed.data.inputs) {
		const results = simulate(parsed.data.inputs);
		scenarioData = {
			scenarioName: parsed.data.inputs.scenario_name,
			...results,
			inputs: parsed.data.inputs
		};
	}

	const html = generateReportHtml({
		scenarioName: scenarioData.scenarioName,
		results: {
			monthlySavings: scenarioData.monthlySavings ?? scenarioData.monthly_savings,
			cumulativeSavings: scenarioData.cumulativeSavings ?? scenarioData.cumulative_savings,
			netSavings: scenarioData.netSavings ?? scenarioData.net_savings,
			paybackMonths: scenarioData.paybackMonths ?? scenarioData.payback_months,
			roiPercentage: scenarioData.roiPercentage ?? scenarioData.roi_percentage
		}
	});

	res.setHeader('Content-Type', 'text/html');
	res.send(html);
});

const port = process.env.PORT || 4000;
app.listen(port, () => {
	console.log(`Server listening on http://localhost:${port}`);
});
