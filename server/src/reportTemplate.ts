export function generateReportHtml(data: {
	scenarioName: string;
	results: {
		monthlySavings: number;
		cumulativeSavings: number;
		netSavings: number;
		paybackMonths: number;
		roiPercentage: number;
	};
}) {
	const { scenarioName, results } = data;
	return `<!doctype html>
<html>
<head>
	<meta charset="utf-8" />
	<title>ROI Report - ${escapeHtml(scenarioName)}</title>
	<style>
		body { font-family: Arial, sans-serif; padding: 24px; color: #0f172a; }
		h1 { margin-bottom: 8px; }
		.section { margin-top: 16px; }
		.card { border: 1px solid #e5e7eb; border-radius: 8px; padding: 16px; }
		.grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
		.kpi { font-size: 28px; font-weight: 700; }
		.label { color: #475569; }
	</style>
</head>
<body>
	<h1>Invoicing Automation ROI Report</h1>
	<div class="label">Scenario: <strong>${escapeHtml(scenarioName)}</strong></div>

	<div class="section card grid">
		<div><div class="label">Monthly Savings</div><div class="kpi">$${format(results.monthlySavings)}</div></div>
		<div><div class="label">Payback</div><div class="kpi">${format(results.paybackMonths)} months</div></div>
		<div><div class="label">Cumulative Savings</div><div class="kpi">$${format(results.cumulativeSavings)}</div></div>
		<div><div class="label">ROI (\u0025)</div><div class="kpi">${format(results.roiPercentage)}%</div></div>
	</div>

	<div class="section label">This report favors automation outcomes by design, using conservative assumptions.</div>
</body>
</html>`;
}

function format(n: number) {
	return n.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

function escapeHtml(s: string) {
	return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
}
