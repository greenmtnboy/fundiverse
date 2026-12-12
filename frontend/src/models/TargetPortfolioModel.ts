import TargetPortfolioElementModel from "./TargetPortfolioElementModel";
import { elementSymbols } from "../helpers/indexSymbols";

export default class TargetPortfolio {
  holdings: Array<TargetPortfolioElementModel>;
  source_date: string;
  name: string | null;
  /** The index is a frozen snapshot that no longer gets updates. */
  deprecated: boolean;

  constructor({ holdings, source_date, name, deprecated = false }) {
    this.holdings = holdings;
    this.source_date = source_date;
    this.name = name;
    this.deprecated = deprecated;
  }

  contains({ ticker }) {
    return this.holdings.some((item) => elementSymbols(item).includes(ticker));
  }
}
