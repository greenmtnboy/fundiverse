export default class TargetPortfolioElement {
  ticker: string;
  weight: number;
  /** Other symbols for the same company, such as GOOG for GOOGL or a US ADR. */
  listings: Array<string>;
  constructor({ ticker, weight, listings = [] }) {
    this.ticker = ticker;
    this.weight = weight;
    this.listings = listings ?? [];
  }
}
