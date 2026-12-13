<template>
  <v-card class="ma-4">
    <v-card-title :data-testid="`cmp-port-${portfolio.name}`" :key="portfolio.name" style="display:'flex'">
      <v-row>
        <v-col col="8">
          {{ portfolio.name }}
          <span class="text-low-emphasis" style="opacity:0.5; font-size: small">({{ timeDisplay }})</span>
        </v-col><v-col class="text-right" col="4">
          <span>
            <v-tooltip>
              <template v-slot:activator="{ props }">
                <v-chip v-if="portfolio.profit_or_loss" v-bind="props" :color="portfolioColor" small outlined>
                  <span class="pr-2">Portfolio Return: </span>
                  <CurrencyItem
                    :value="portfolio.profit_or_loss.value ? portfolio.profit_or_loss : { currency: 'USD', value: portfolio.profit_or_loss }" />
  

                    <span class="pl-2">({{ portfolioReturnPercentage }}%)</span>
                </v-chip>
              </template>
              <span>Dividends:
                <CurrencyItem v-if="portfolio.dividends" :value="portfolio.dividends" /> Appreciation:
                <CurrencyItem v-if="portfolio.appreciation" :value="portfolio.appreciation" />
              </span>
            </v-tooltip>
          </span></v-col>
      </v-row>
    </v-card-title>
    <v-alert type="error" v-if="portfolio.error">{{ portfolio.error }}</v-alert>
    <v-alert type="warning" density="compact" v-else-if="degradedProviders.length" data-testid="partial-alert">
      Showing saved holdings for {{ degradedProviders.join(", ") }}. Everything else is live, and orders will only be
      placed on the providers you are authenticated to.
    </v-alert>
    <v-card-text class="text-high-emphasis text--primary">
      <div>
        <p class="text-high-emphasis font-weight-black text--primary">
          A portfolio across {{ portfolio.components.length }} providers with
          target size
          <CurrencyItem :value="{ currency: '$', value: portfolio.target_size }" />
        </p>
        <p v-if="selectedIndex">
          Based on index
          <span class="font-weight-black" :style="{ color: 'purple' }">{{ selectedIndex }}</span>
          <v-chip v-if="deprecatedIndexes.has(selectedIndex)" color="warning" size="small" class="ml-1"
            data-testid="deprecated-index-chip">deprecated, last updated {{ deprecatedIndexes.get(selectedIndex) }}</v-chip>
          with {{ customizationCount }} customizations.
        </p>
        <p v-else :style="{ color: 'orange' }">
          No target index selected. Click customize to set.
        </p>
      </div>
      <div></div>
      <v-divider class="pb-4"></v-divider>
      <template v-if="portfolio.loading">
        <v-progress-linear indeterminate color="green-lighten-3" height="20">
        </v-progress-linear>
        <v-progress-linear indeterminate reverse color="blue-lighten-3" height="20">
        </v-progress-linear>
        <v-progress-linear v-if="selectedIndex" indeterminate color="orange-lighten-3" height="20">
        </v-progress-linear>
      </template>
      <template v-else>
        <v-progress-linear color="green-lighten-3" v-model="portfolioInTargetPercent" height="20">
          <p class="text-high-emphasis font-weight-black">
            <CurrencyItem :loading="portfolio.loading" :value="{ currency: '$', value: portfolioInTargetSum }" />, {{
      portfolioInTargetPercent }}% of target with index stocks
          </p>
        </v-progress-linear>
        <v-progress-linear color="blue-lighten-3" v-model="portfolioPercentOfTarget" height="20">
          <p class="text-high-emphasis font-weight-black">
            <CurrencyItem :loading="portfolio.loading" :value="{ currency: '$', value: portfolioSum }" />, {{
      portfolioPercentOfTarget }}% of target including all stocks
          </p>
        </v-progress-linear>
        <template v-if="selectedIndex">
          <v-progress-linear v-if="targetLoading || targetHoldings === null" :indeterminate="!targetError" color="orange-lighten-3"
            height="20" data-testid="target-shortfall-bar">
            <p class="text-high-emphasis font-weight-black">
              {{ targetError ? "Couldn't load target index" : "Calculating shortfall to target" }}
            </p>
          </v-progress-linear>
          <v-progress-linear v-else color="orange-lighten-3" v-model="targetCompletePercent" height="20"
            data-testid="target-shortfall-bar">
            <p class="text-high-emphasis font-weight-black">
              <CurrencyItem :value="{ currency: '$', value: targetShortfall }" /> short of target in every index stock
              <template v-if="targetShortfall > 0 && availableCash > 0">
                (<CurrencyItem :value="{ currency: '$', value: Math.max(0, targetShortfall - availableCash) }" />
                beyond available cash)
              </template>
            </p>
          </v-progress-linear>
        </template>
      </template>
    </v-card-text>
    <v-card-text class="pt-0">
      <v-divider class="pb-4 pt-0"></v-divider>

      <template v-for="sportfolio in portfolio.components" :key="sportfolio.name">
        <SubPortfolio :id="sportfolio.name" :portfolio="sportfolio" :parentName="portfolio.name" :portfolioTotal="portfolioSum"
          :refresh="() => refreshChild(sportfolio)" />
      </template>
      <!-- <div v-for="sportfolio in portfolio.components" :key="sportfolio.name"> 
                {{ sportfolio.holdings }}</div> -->
      <v-alert type="info" v-if="portfolio.keys.length === 0" closable close-label="Dismiss Hint">Add a provider to get
        started! Providers are the actual brokerages that
        can hold your stocks and are needed to fetch up-to-date stock
        information as you set up your portfolio. If you're just getting
        started, you can sign up for a Alpaca paper account in minutes and
        explore with fake money, no bank account provided.
      </v-alert>
      <v-alert type="info" v-if="!selectedIndex" closable close-label="Dismiss Hint">Click the configure button to set
        up an
        index to build against for this
        portfolio. You can choose from a variety of pre-built indexes, or build
        your own! You'll need an index set to start purchasing stocks.
      </v-alert>
    </v-card-text>
    <v-card-actions>
      <!-- only cash at an authenticated provider can actually be spent -->
      <ConfirmPurchase :selectedIndex="selectedIndex" :targetSize="portfolio.target_size"
        :cash="portfolio.investable_cash" :providers="portfolio.keys" :portfolioName="portfolio.name"
        :disabled="portfolio.loading" />
      <UploadOrders :portfolioName="portfolio.name" :providers="portfolio.keys"
        :disabled="portfolio.loading || portfolio.keys.length === 0" />
      <v-btn :disabled="portfolio.keys.length === 0" @click="navigatePortfolio">
        Configure
      </v-btn>
            <v-btn :disabled="portfolio.keys.length === 0" @click="navigateAnalytics">
       Analytics
      </v-btn>
      <ProviderLoginPopup  :portfolioName="portfolio.name" :providerKeys="portfolio.keys" />

      <v-btn :disabled="portfolio.keys.length === 0 || portfolio.loading" @click="refresh">
        Refresh
      </v-btn>
      <ExportDatabaseButton :portfolioName="portfolio.name"
        :disabled="portfolio.keys.length === 0 || portfolio.loading" />
      <ConfirmationButton :dataTestId="`btn-del-${portfolio.name}`" :onClick="remove" text="Delete" />
      <!-- <v-btn :disabled="portfolio.loading" @click="remove"  color="red" prependIcon="mdi-cancel">
                Delete
            </v-btn> -->
    </v-card-actions>
  </v-card>
</template>

<script lang="ts">
import CompositePortfolioModel from "/src/models/CompositePortfolioModel";
import ProviderLoginPopup from "/src/components/portfolio/ProviderLoginPopup.vue";
import SubPortfolio from "./SubPortfolio.vue";
import CurrencyItem from "../generic/CurrencyItem.vue";
import ConfirmPurchase from "../purchase/ConfirmPurchase.vue";
import UploadOrders from "../purchase/UploadOrders.vue";
import ConfirmationButton from "../generic/ConfirmationButton.vue";
import ExportDatabaseButton from "./ExportDatabaseButton.vue";
import instance from "../../api/instance";
import { elementSymbols, elementsBySymbol } from "../../helpers/indexSymbols";
import { mapActions, mapGetters } from "vuex";
export default {
  name: "CompositePortfolioView",
  components: {
    SubPortfolio,
    ProviderLoginPopup,
    CurrencyItem,
    ConfirmPurchase,
    UploadOrders,
    ConfirmationButton,
    ExportDatabaseButton,
  },
  data() {
    return {
      saving: false,
      showSaveSuccess: false,
      showLoadSuccess: false,
      // customized target weights, fetched here since the store only has
      // them after visiting the configure page
      targetHoldings: null,
      targetLoading: false,
      targetError: null,
    };
  },
  computed: {
    ...mapGetters(["portfolioCustomizations", "indexes", "deprecatedIndexes"]),
    degradedProviders() {
      return this.portfolio.components
        .filter((component) => component.isUnusable)
        .map((component) => component.provider);
    },
    // TODO: disable buy button when not logged in
    // canPurchase() {
    //     for x in this.portfolio.components {
    //         if (x.holdings.length == 0) {
    //             return false
    //         }
    //     }
    // },
    portfolioReturnPercentage() {
      const percentage = (this.portfolio.profit_or_loss.value / (this.portfolioSum - this.portfolio.profit_or_loss.value)) * 100;
      return percentage.toFixed(2);
    },
    timeDisplay() {
      const options: Intl.DateTimeFormatOptions = {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
        hour: "numeric",
        minute: "numeric",
      };
      const dateString = new Date(
        this.portfolio.refreshed_at * 1000,
      ).toLocaleDateString(undefined, options);
      if (this.portfolio.error) {
        return `Refresh failed. Showing data as of ${dateString}.`;
      }
      return `Refreshed ${dateString}`;
    },
    customizations() {
      const custom = this.portfolioCustomizations.get(this.portfolio.name);
      return custom;
    },
    customizationCount() {
      if (this.customizations) {
        return this.customizations.customizationCount;
      }
      return 0;
    },
    portfolioColor() {
      if (this.portfolio.profit_or_loss.value > 0) {
        return "green";
      } else if (this.portfolio.profit_or_loss.value < 0) {
        return "red";
      }
      return "gray";
    },
    selectedIndex() {
      if (!this.customizations) {
        return null;
      }
      return this.customizations.indexPortfolio;
    },
    portfolioMatchedHoldings() {
      const index = this.indexes.find(
        (element) => element.name == this.selectedIndex,
      );
      if (!index) {
        return [];
      }
      const indexTickers = elementsBySymbol(index.holdings);
      return this.portfolio.holdings.filter((element) =>
        indexTickers.has(element.ticker),
      );
    },
    portfolioInTargetSum() {
      return Number(
        this.portfolioMatchedHoldings.reduce(
          (sum, holding) =>
            BigInt(sum + BigInt(Math.floor(holding.value.value * 10000))) >>
            BigInt(0),
          BigInt(0),
        ) / BigInt(10000),
      );
    },
    portfolioInTargetPercent() {
      return Math.round(
        (this.portfolioInTargetSum / this.portfolio.target_size) * 100,
      );
    },
    portfolioSum() {
      return Number(
        this.portfolio.holdings.reduce(
          (sum, holding) =>
            BigInt(sum + BigInt(Math.floor(holding.value.value * 10000))) >>
            BigInt(0),
          BigInt(0),
        ) / BigInt(10000),
      );
    },
    portfolioPercentOfTarget() {
      return Math.round((this.portfolioSum / this.portfolio.target_size) * 100);
    },
    targetRequest() {
      if (!this.selectedIndex || !this.customizations) {
        return null;
      }
      return {
        index: this.selectedIndex,
        stock_exclusions: Array.from(this.customizations.excludedTickers),
        list_exclusions: Array.from(this.customizations.excludedLists),
        stock_modifications: this.customizations.stockModifications,
        list_modifications: this.customizations.listModifications,
        reweight: this.customizations.reweightIndex,
      };
    },
    targetRequestKey() {
      return JSON.stringify(this.targetRequest);
    },
    /**
     * Cash needed to bring every under-target index stock up to its target
     * value. Overweight holdings don't offset this, since we never sell.
     */
    targetShortfall() {
      if (!this.targetHoldings) {
        return 0;
      }
      const held = new Map();
      for (const holding of this.portfolio.holdings) {
        held.set(
          holding.ticker,
          (held.get(holding.ticker) || 0) + Number(holding.value.value),
        );
      }
      return this.targetHoldings.reduce((total, target) => {
        const targetValue = Number(target.weight) * this.portfolio.target_size;
        const heldValue = elementSymbols(target).reduce(
          (sum, symbol) => sum + (held.get(symbol) || 0),
          0,
        );
        return total + Math.max(0, targetValue - heldValue);
      }, 0);
    },
    targetCompletePercent() {
      if (!this.portfolio.target_size) {
        return 0;
      }
      return Math.round(
        (1 - this.targetShortfall / this.portfolio.target_size) * 100,
      );
    },
    availableCash() {
      return Number(this.portfolio.investable_cash?.value || 0);
    },

    // selectedIndex() {
    //     return this.$store.getters.selectedIndex;
    // }
  },
  props: {
    portfolio: {
      type: CompositePortfolioModel,
      required: true,
    },
  },
  watch: {
    targetRequestKey: {
      handler() {
        this.fetchTargetHoldings();
      },
      immediate: true,
    },
  },
  methods: {
    async fetchTargetHoldings() {
      const request = this.targetRequest;
      const key = this.targetRequestKey;
      if (!request) {
        this.targetHoldings = null;
        return;
      }
      this.targetLoading = true;
      this.targetError = null;
      try {
        const response = await instance.makeAsyncRequest("generate_index", request);
        // a newer customization may have started its own fetch meanwhile
        if (key === this.targetRequestKey) {
          this.targetHoldings = response.data.holdings;
        }
      } catch (e) {
        if (key === this.targetRequestKey) {
          this.targetError = e;
        }
      } finally {
        if (key === this.targetRequestKey) {
          this.targetLoading = false;
        }
      }
    },
    ...mapActions([
      "refreshCompositePortfolio",
      "saveCompositePortfolios",
      "removeCompositePortfolio",
    ]),
    navigatePortfolio() {
      this.$router.push({ path: `composite_portfolio/${this.portfolio.name}` });
    },
    navigateAnalytics() {
      this.$router.push({ path: `portfolio_analytics/${this.portfolio.name}` });
    },
    async refreshChild(sportfolio) {
      await this.refreshCompositePortfolio({
        portfolioName: this.portfolio.name,
        keys: this.portfolio.keys,
        providersToRefresh: [sportfolio.provider],
      });
      await this.saveCompositePortfolios();
    },
    async refresh() {
      this.error = null;
      try {
        // no explicit target list: the backend refreshes every provider we
        // are authenticated to and leaves the rest on their last snapshot
        await this.refreshCompositePortfolio({
          portfolioName: this.portfolio.name,
          keys: this.portfolio.keys,
        });
        await this.saveCompositePortfolios();
      } catch (e) {
        this.error = e;
      }
    },
    async remove() {
      await this.removeCompositePortfolio({
        portfolioName: this.portfolio.name,
        keys: this.portfolio.keys,
      });
    },
  },
};
</script>