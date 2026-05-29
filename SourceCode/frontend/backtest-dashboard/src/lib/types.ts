export type BacktestRunSummary = {
	id: string;
	strategyName: string;
	strategyVersion: string;
	startedUtc: string;
	finishedUtc: string | null;
	status: string;
	parametersJson: string;
};

export type BacktestRunMetricRow = {
	key: string;
	value: number;
};

export type BacktestRunDetail = {
	run: BacktestRunSummary;
	error: string | null;
	metrics: BacktestRunMetricRow[];
};
