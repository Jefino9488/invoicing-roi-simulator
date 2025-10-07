import React, { useEffect, useMemo, useState } from 'react';

type Inputs = {
	scenario_name: string;
	monthly_invoice_volume: number;
	num_ap_staff: number;
	avg_hours_per_invoice: number;
	hourly_wage: number;
	error_rate_manual: number; // percent, e.g. 0.5
	error_cost: number;
	time_horizon_months: number;
	one_time_implementation_cost?: number;
};

const defaultInputs: Inputs = {
	scenario_name: 'Q4_Pilot',
	monthly_invoice_volume: 2000,
	num_ap_staff: 3,
	avg_hours_per_invoice: 0.17,
	hourly_wage: 30,
	error_rate_manual: 0.5,
	error_cost: 100,
	time_horizon_months: 36,
	one_time_implementation_cost: 50000
};

const API_BASE = (import.meta as any).env?.VITE_API_URL || 'http://localhost:4000';

function toNumber(v: string) {
	const n = Number(v);
	return Number.isFinite(n) ? n : 0;
}

function useSimulated(inputs: Inputs) {
	const [data, setData] = useState<any | null>(null);
	const [loading, setLoading] = useState(false);
	useEffect(() => {
		let cancelled = false;
		async function run() {
			setLoading(true);
			try {
				const res = await fetch(`${API_BASE}/simulate`, {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify(inputs)
				});
				const json = await res.json();
				if (!cancelled) setData(json);
			} finally {
				if (!cancelled) setLoading(false);
			}
		}
		run();
		return () => { cancelled = true; };
	}, [JSON.stringify(inputs)]);
	return { data, loading };
}

export function App() {
	const [inputs, setInputs] = useState<Inputs>(defaultInputs);
	const { data } = useSimulated(inputs);
	const [scenarios, setScenarios] = useState<any[]>([]);
	const [email, setEmail] = useState('');
	const [reportHtml, setReportHtml] = useState<string | null>(null);

	async function refreshScenarios() {
		const res = await fetch(`${API_BASE}/scenarios`);
		setScenarios(await res.json());
	}
	useEffect(() => { refreshScenarios(); }, []);

	async function saveScenario() {
		const res = await fetch(`${API_BASE}/scenarios`, {
			method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(inputs)
		});
		if (res.ok) await refreshScenarios();
	}

	async function deleteScenario(id: string) {
		await fetch(`${API_BASE}/scenarios/${id}`, { method: 'DELETE' });
		await refreshScenarios();
	}

	async function loadScenario(id: string) {
		const res = await fetch(`${API_BASE}/scenarios/${id}`);
		const s = await res.json();
		setInputs({
			scenario_name: s.scenarioName,
			monthly_invoice_volume: s.monthlyInvoiceVolume,
			num_ap_staff: s.numApStaff,
			avg_hours_per_invoice: s.avgHoursPerInvoice,
			hourly_wage: s.hourlyWage,
			error_rate_manual: s.errorRateManual,
			error_cost: s.errorCost,
			time_horizon_months: s.timeHorizonMonths,
			one_time_implementation_cost: s.oneTimeImplementationCost
		});
	}

	async function generateReport() {
		if (!email) { alert('Enter email to download report'); return; }
		const res = await fetch(`${API_BASE}/report/generate`, {
			method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, inputs })
		});
		const html = await res.text();
		setReportHtml(html);
	}

	return (
		<div style={{ fontFamily: 'Inter, system-ui, Arial', padding: 16, color: '#0f172a' }}>
			<h1 style={{ marginBottom: 8 }}>Invoicing ROI Simulator</h1>
			<div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
				<div style={{ border: '1px solid #e5e7eb', borderRadius: 8, padding: 16 }}>
					<h3>Inputs</h3>
					<div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
						<label>Scenario Name<input value={inputs.scenario_name} onChange={(e) => setInputs({ ...inputs, scenario_name: e.target.value })} /></label>
						<label>Monthly Invoice Volume<input type="number" value={inputs.monthly_invoice_volume} onChange={(e) => setInputs({ ...inputs, monthly_invoice_volume: toNumber(e.target.value) })} /></label>
						<label># of AP Staff<input type="number" value={inputs.num_ap_staff} onChange={(e) => setInputs({ ...inputs, num_ap_staff: toNumber(e.target.value) })} /></label>
						<label>Avg Hours / Invoice<input type="number" step="0.01" value={inputs.avg_hours_per_invoice} onChange={(e) => setInputs({ ...inputs, avg_hours_per_invoice: toNumber(e.target.value) })} /></label>
						<label>Hourly Wage ($)<input type="number" step="0.01" value={inputs.hourly_wage} onChange={(e) => setInputs({ ...inputs, hourly_wage: toNumber(e.target.value) })} /></label>
						<label>Error Rate Manual (%)<input type="number" step="0.01" value={inputs.error_rate_manual} onChange={(e) => setInputs({ ...inputs, error_rate_manual: toNumber(e.target.value) })} /></label>
						<label>Error Cost ($)<input type="number" step="0.01" value={inputs.error_cost} onChange={(e) => setInputs({ ...inputs, error_cost: toNumber(e.target.value) })} /></label>
						<label>Time Horizon (months)<input type="number" value={inputs.time_horizon_months} onChange={(e) => setInputs({ ...inputs, time_horizon_months: toNumber(e.target.value) })} /></label>
						<label>One-time Implementation ($)<input type="number" step="0.01" value={inputs.one_time_implementation_cost ?? 0} onChange={(e) => setInputs({ ...inputs, one_time_implementation_cost: toNumber(e.target.value) })} /></label>
					</div>
					<div style={{ marginTop: 12 }}>
						<button onClick={saveScenario}>Save Scenario</button>
					</div>
				</div>
				<div style={{ border: '1px solid #e5e7eb', borderRadius: 8, padding: 16 }}>
					<h3>Results</h3>
					{data ? (
						<div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
							<div><div style={{ color: '#475569' }}>Monthly Savings</div><div style={{ fontSize: 24, fontWeight: 700 }}>${Number(data.monthly_savings).toLocaleString()}</div></div>
							<div><div style={{ color: '#475569' }}>Payback (months)</div><div style={{ fontSize: 24, fontWeight: 700 }}>{data.payback_months}</div></div>
							<div><div style={{ color: '#475569' }}>Cumulative Savings</div><div style={{ fontSize: 24, fontWeight: 700 }}>${Number(data.cumulative_savings).toLocaleString()}</div></div>
							<div><div style={{ color: '#475569' }}>ROI (%)</div><div style={{ fontSize: 24, fontWeight: 700 }}>{data.roi_percentage}%</div></div>
						</div>
					) : (
						<div>Calculating...</div>
					)}
					<div style={{ marginTop: 12 }}>
						<input placeholder="your@email"
							value={email}
							onChange={(e) => setEmail(e.target.value)}
							style={{ marginRight: 8 }}
						/>
						<button onClick={generateReport}>Generate Report</button>
					</div>
				</div>
			</div>

			<div style={{ marginTop: 16, border: '1px solid #e5e7eb', borderRadius: 8, padding: 16 }}>
				<h3>Saved Scenarios</h3>
				<div style={{ display: 'grid', gridTemplateColumns: '1fr 120px 120px', gap: 8 }}>
					{scenarios.map((s) => (
						<React.Fragment key={s.id}>
							<div>{s.scenarioName}</div>
							<button onClick={() => loadScenario(s.id)}>Load</button>
							<button onClick={() => deleteScenario(s.id)}>Delete</button>
						</React.Fragment>
					))}
				</div>
			</div>

			{reportHtml && (
				<div style={{ marginTop: 16 }}>
					<h3>Report Preview</h3>
					<iframe srcDoc={reportHtml} style={{ width: '100%', height: 480, border: '1px solid #e5e7eb' }} />
				</div>
			)}
		</div>
	);
}
