<template>
  <v-card>
    <v-card-title class="d-flex justify-center align-center"
      >Configure {{ portfolioName }}</v-card-title
    >
    <v-row class="d-flex justify-center align-center px-2">
      <v-col cols="6">
        <v-text-field
          class="input-field"
          variant="solo"
          @input="handlePortfolioSizeInput"
          label="Target Portfolio Size"
          v-model="portfolioTarget"
          :rules="numberValidationRules"
        >
        </v-text-field>
      </v-col>
      <v-col cols="6">
        <v-text-field
          @update:modelValue="(newValue) => handlePortfolioSearchText(newValue)"
          class="input-field"
          label="Search Tickers"
          variant="solo"
          v-model="searchQueryInternal"
          placeholder="AAPL"
      /></v-col>
    </v-row>
    <v-row class="min-display">
      <v-col cols="6" min-width="300px">
        <v-card>
          <v-card-title style="min-height: 90px" class="text-center">
            <v-select
              v-model="selectedSubPortfolio"
              :items="subPortfolioKeys"
              density="compact"
              variant="solo"
              label="Sub Portfolio"
              :disabled="compareLoading"
            ></v-select>
            <v-progress-linear
              color="blue-lighten-3"
              v-model="portfolioPercentOfGoal"
              height="15"
            >
              <span class="text-caption"
                >{{ portfolioPercentOfGoal }}% of Target Size</span
              >
            </v-progress-linear>
            <v-progress-linear
              color="green-lighten-3"
              height="15"
              v-model="portfolioPercentOfTarget"
            >
              <span class="text-caption"
                >{{ portfolioPercentOfTarget }}% Only Index Stocks</span
              >
            </v-progress-linear>
          </v-card-title>
          <v-card-actions>

            <v-col
              cols="4"
              class="d-flex justify-center align-center px-2 py-0"
            >
              <v-btn
                :loading="refreshLoading"
                class="d-flex flex-column"
                @click="getPortfolio()"
                >Refresh
              </v-btn>
            </v-col>
            <v-col
              cols="4"
              class="d-flex justify-center align-center px-2 py-0"
            >
              <ExportDatabaseButton :portfolioName="portfolioName" />
            </v-col>
            <v-col
              cols="4"
              class="d-flex justify-center align-center px-2 py-0"
            >
              <v-btn
                color="primary"
                :loading="refreshLoading || saving"
                class="d-flex flex-column"
                @click="saveChanges()"
                >Save Changes
              </v-btn>
            </v-col>
          </v-card-actions>
          <v-card-text>
            <PortfolioView
              :searchQuery="searchQuery"
              :portfolio="displayPortfolio"
              :targetSize="portfolio.target_size"
            />
          </v-card-text>
        </v-card>
      </v-col>
      <v-col cols="6" min-width="300px">
        <v-card>
          <v-card-title style="min-height: 108px" class="text-center">
            <v-autocomplete
              @update:modelValue="(newValue) => getTargetPortfolio(newValue)"
              v-model="selectedIndex"
              :items="indexKeys"
              density="compact"
              variant="solo"
              label="Target Portfolio"
              :disabled="compareLoading"
              data-testid="target-index-select"
            ></v-autocomplete>
          </v-card-title>
          <v-alert
            v-if="deprecatedAsOf"
            type="warning"
            density="compact"
            class="mx-4"
            data-testid="deprecated-index-alert"
          >
            {{ selectedIndex }} is deprecated. Its stocks and weights were last
            updated {{ deprecatedAsOf }} and won't be updated again. Pick another
            index to keep up with the market.
          </v-alert>
          <v-card-actions>
            <span>
            <TailorComponent :portfolioName="portfolioName" />
            <IconTooltip
              text="Further customize the selected index by excluding or reweighting individual stocks or lists of stocks"
            />
            </span>
            <span>
            <v-checkbox-btn
              :disabled="!selectedIndex"
              v-model="reweightTarget"
              @update:modelValue="(_) => getTargetPortfolio(selectedIndex)"
              label="Reweight"
            />
            </span>
            <IconTooltip
              text="Scale the weights of stocks in the index by the changes in their prices from the date of the index. For example, if a index is a snapshot from Q3 2023 and it is Q4, reweight %s based on the changes in component prices between the index date and current date."
            />
            <v-spacer />
          </v-card-actions>

          <v-card-text>
            <v-row class="py-5" height="15" v-if="targetLoading">
              <v-progress-linear
                height="15"
                indeterminate
                color="primary"
              ></v-progress-linear>
            </v-row>
            <TargetPortfolioView
              v-else-if="targetPortfolio"
              :portfolio="targetPortfolio"
              :searchQuery="searchQuery"
              :targetSize="portfolio.target_size"
              :portfolioName="portfolioName"
            />
          </v-card-text>
        </v-card>
      </v-col>
    </v-row>
    <v-card-actions class="pa-6">
      <v-row>
        <v-col>
          <v-row v-if="targetPortfolio" justify="center"
            >Showing up to {{ displayLength }} of
            {{ portfolio.holdings.length }} and
            {{ targetPortfolio.holdings.length }}</v-row
          >
          <v-row v-else justify="center"
            >Showing up to {{ displayLength }} of
            {{ portfolio.holdings.length }}</v-row
          >
          <v-row justify="center"
            ><v-btn v-if="maxLength > displayLength" @click="expandList()"
              >Load More</v-btn
            ></v-row
          >
        </v-col>
      </v-row>
    </v-card-actions>
  </v-card>
</template>
<style>
.input-field {
  height: 48px;
  /* Adjust the height value as needed */
}

.custom-card {
  min-width: 600px;
  /* Adjust the value as per your requirement */
}
</style>
<script lang="ts">
//Components
import PortfolioView from "./portfolio/PortfolioView.vue";
import TargetPortfolioView from "./target_portfolio/TargetPortfolioView.vue";
import TailorComponent from "./tailor/TailorComponent.vue";
import IconTooltip from "./generic/IconTooltip.vue";
import ExportDatabaseButton from "./portfolio/ExportDatabaseButton.vue";

// Models
import PortfolioElementModel from "../models/PortfolioElementModel";
import TargetPortfolioModel from "../models/TargetPortfolioModel";
import TargetPortfolioElementModel from "../models/TargetPortfolioElementModel";
import CurrencyModel from "../models/CurrencyModel";
import CompositePortfolioModel from "/src/models/CompositePortfolioModel";

//API
import instance from "../api/instance";
import exceptions from "../api/exceptions";
import debounce from "../helpers/debounce";
import { elementsBySymbol } from "../helpers/indexSymbols";

import { mapActions, mapGetters } from "vuex";

export default {
  name: "CompositePortfolioManagementView",
  components: {
    PortfolioView,
    TargetPortfolioView,
    TailorComponent,
    IconTooltip,
    ExportDatabaseButton,
    // ConfirmPurchase
  },
  props: {
    portfolioName: {
      type: String,
      required: false,
      default: "",
    },
  },
  data() {
    return {
      portfolioTarget: null,
      reweightTarget: false,
      selectedIndex: null,
      targetLoading: false,
      compareLoading: false,
      refreshLoading: false,
      searchQueryInternal: "",
      searchQuery: "",
      selectedSubPortfolio: "All",
      saving: false,
      showSaveSuccess: false,
      cash: new CurrencyModel({
        value: 0,
        currency: "$",
      }),
      loaded: false,
    };
  },
  computed: {
    ...mapGetters([
      "compositePortfolios",
      "portfolioCustomizations",
      "indexNames",
      "deprecatedIndexes",
      "getCustomizationByName",
      "getTargetPortfolioByName",
    ]),
    targetPortfolio() {
      return this.getTargetPortfolioByName(this.portfolio.name);
    },
    routerDebug() {
      return this.$route.params;
    },
    indexKeys() {
      // deprecated indexes stay selectable, below the ones still updated
      const isDeprecated = (name) => this.deprecatedIndexes.has(name);
      return [
        ...this.indexNames.filter((name) => !isDeprecated(name)),
        ...this.indexNames.filter(isDeprecated),
      ].map((name) => ({
        title: isDeprecated(name) ? `${name} (deprecated)` : name,
        value: name,
      }));
    },
    deprecatedAsOf() {
      return this.deprecatedIndexes.get(this.selectedIndex);
    },
    subPortfolioKeys() {
      const keys = [...this.portfolio.keys];
      keys.push("All");
      return keys;
    },
    displayPortfolio() {
      const local = this;
      if (this.selectedSubPortfolio === "All") {
        return this.portfolio;
      } else {
        return this.portfolio.components.find(
          (portfolio) => portfolio.provider === local.selectedSubPortfolio,
        );
      }
    },
    portfolioCustomization() {
      return this.getCustomizationByName(this.portfolio.name);
    },
    portfolio() {
      const matched = this.compositePortfolios.find(
        (portfolio) => portfolio.name === this.portfolioName,
      );

      if (!matched) {
        return new CompositePortfolioModel({
          name: this.portfolioName,
          holdings: [],
          components: [],
          cash: { value: 0, currency: "$" },
          target_size: 50000,
          refreshed_at: null,
          profit_or_loss: 0.0,
          profit_or_loss_v2: null,
          dividends: { value: 0, currency: "$" },
          appreciation: { value: 0, currency: "$" },
        });
      }
      return matched;
    },
    loading() {
      return this.compareLoading || this.refreshLoading;
    },
    provider() {
      return this.$store.getters.provider;
    },
    portfolioSum() {
      return Number(this.portfolio.totalValue);
    },
    portfolioPercentOfGoal() {
      if (!this.portfolioTarget) {
        return 100;
      }
      return Math.round((this.portfolioSum / this.portfolioTarget) * 100);
    },
    portfolioPercentOfTarget() {
      return Math.round(
        (this.portfolio.valueInIndex(this.targetPortfolio) /
          this.portfolioTarget) *
          100,
      );
    },
    numberValidationRules() {
      return [
        (value) => {
          if (!value || /^[0-9\\.]+$/.test(value)) {
            return true;
          }
          return "Only numbers are allowed.";
        },
      ];
    },
    displayLength() {
      return this.$store.getters.displayLength;
    },
    maxLength() {
      if (!this.targetPortfolio) {
        return this.portfolio.holdings.length;
      }
      return Math.max(
        this.portfolio.holdings.length,
        this.targetPortfolio.holdings.length,
      );
    },
  },
  methods: {
    ...mapActions([
      "setDisplayLength",
      "setStockLists",
      "loadDefaultModifications",
      "loadCompositePortfolios",
      "saveCompositePortfolios",
      "saveCustomizations",
      "loadCustomizations",
      "getStockLists",
      "loadIndexes",
      "setPortfolioTargetIndex",
      "setPortfolioSize",
      "setTargetPortfolio",
    ]),
    handlePortfolioSearchText: debounce(function () {
      // Code to execute after the debounce delay
      this.searchQuery = this.searchQueryInternal;
    }, 300),
    handlePortfolioSizeInput: debounce(function () {
      // Code to execute after the debounce delay
      this.setPortfolioSize({
        portfolioName: this.portfolioName,
        size: Number(this.portfolioTarget),
      });
    }, 300), // Debounce delay in milliseconds

    getTargetPortfolio(newValue) {
      if (this.targetLoading) {
        return;
      }
      this.targetLoading = true;

      const target = newValue || this.selectedIndex;
      return instance["makeAsyncRequest"]("generate_index", {
        provider: this.provider,
        index: target,
        stock_exclusions: Array.from(
          this.portfolioCustomization.excludedTickers,
        ),
        list_exclusions: Array.from(this.portfolioCustomization.excludedLists),
        stock_modifications: this.portfolioCustomization.stockModifications,
        list_modifications: this.portfolioCustomization.listModifications,
        reweight: this.reweightTarget,
      })
        .then((response) => {
          const portfolioHoldings = response.data.holdings.map(
            (dict) => new TargetPortfolioElementModel(dict),
          );
          const targetPortfolio = new TargetPortfolioModel({
            holdings: portfolioHoldings,
            source_date: response.data.source_date,
            name: target,
          });
          this.setTargetPortfolio({
            portfolioName: this.portfolioName,
            targetPortfolio: targetPortfolio,
          });
          if (newValue) {
            this.setPortfolioTargetIndex({
              portfolioName: this.portfolioName,
              index: target,
            });
          }

          this.updatedPortfolioWithTargets();
        })
        .catch((error) => {
          if (error instanceof exceptions.auth) {
            // Handle the custom exception
            console.log("Authentication error, redirecting");
          } else {
            throw error;
          }
        })
        .finally(() => {
          this.targetLoading = false;
        });
    },
    updatedPortfolioWithTargets() {
      // update our existing portfolio with targets
      let newHoldings: Array<PortfolioElementModel> = [];
      const targets = elementsBySymbol<TargetPortfolioElementModel>(
        this.targetPortfolio.holdings,
      );
      // a company held under several symbols (GOOG and GOOGL) has one target,
      // which its holdings split in proportion to their value
      const held = new Map();
      const count = new Map();
      this.portfolio.holdings.forEach((element) => {
        const target = targets.get(element.ticker);
        const value = Number(element.value.value) || 0;
        held.set(target, (held.get(target) || 0) + value);
        count.set(target, (count.get(target) || 0) + 1);
      });
      this.portfolio.holdings.forEach((element) => {
        const targetElement = targets.get(element.ticker);
        if (targetElement) {
          const total = held.get(targetElement);
          const share = total
            ? (Number(element.value.value) || 0) / total
            : 1 / count.get(targetElement);
          element.targetWeight = Number(targetElement.weight) * share;
        }
        else {
          element.targetWeight = 0;
        }
        newHoldings.push(element);
      });
      this.portfolio.holdings = newHoldings;
    },
    async getPortfolio() {
      // shim in current getter
      // TODO: clean up later
      if (!this.portfolioTarget) {
        this.portfolioTarget = this.portfolio.target_size;
      }
      if (!this.selectedIndex && this.portfolioCustomization) {
        this.selectedIndex = this.portfolioCustomization.indexPortfolio;
        this.reweightTarget = this.portfolioCustomization.reweightIndex;
      }
      await this.loadCompositePortfolios();
      return this.compositePortfolios;
    },
    async saveChanges() {
      this.saving = true;
      await this.saveCompositePortfolios();
      // Reset the success state after a delay
      setTimeout(() => {
        this.saving = false;
        this.showSaveSuccess = true;
      }, 1000);
      setTimeout(() => {
        this.showSaveSuccess = false;
      }, 2500);
    },
    expandList() {
      let next = Math.min(
        this.maxLength,
        this.$store.getters.displayLength + 50,
      );
      this.setDisplayLength(next);
    },
  },
  async mounted() {
    this.$store.watch(
      (_state, getters) => [getters.portfolioCustomizations],
      () => {
        if (this.selectedIndex) {
          this.getTargetPortfolio();
        }
      },
    );
    await this.loadCustomizations();
    await this.loadCompositePortfolios();
    await this.getPortfolio();

    // this.getPortfolio()
    this.loadIndexes();

    this.getStockLists();
    this.getTargetPortfolio();

  },
};
</script>
