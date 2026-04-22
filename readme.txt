# Bangladesh District-Level Wheat Yield Forecasting (2024)

## OVERVIEW
This repository contains a machine learning pipeline designed to predict district-level wheat production across Bangladesh. By integrating historical agricultural data with satellite-derived climatic covariates, the model provides highly accurate forecasts and interpretable insights into climate-induced yield volatility.

## DATA SOURCES
- **Administrative Data:** Historical wheat production and area data (BBS).
- **Remote Sensing Data:** Covariates extracted via Google Earth Engine (GEE), including CHIRPS rainfall, MODIS Land Surface Temperature, and EVI.

## METHODOLOGY & PIPELINE
The core pipeline is contained within `model_script.ipynb` and executes the following steps:
1. **Data Integration & Cleaning:** Merges production and covariate data, applies a district-specific mean imputation for missing values, and aligns geographic naming conventions.
2. **Feature Engineering:** Computes agronomic metrics such as a Vapor Pressure Deficit (VPD) Proxy and a District Capacity baseline.
3. **Modeling:** Implements a Stacking Ensemble Regressor combining the non-linear strengths of CatBoost and Random Forest models.
4. **Interpretability:** Generates SHAP (Shapley) beeswarm and importance plots to decode model logic and identify critical predictive thresholds.
5. **Geospatial Mapping:** Generates an interactive Leaflet.js map (`forecast_geographic_map.html`) projecting the 2024 predictions onto district boundaries.

## KEY RESULTS (2024 BLIND TEST)
- **Performance:** The Stacking Ensemble achieved an **R-squared of 0.8481** and an **MAE of 4,234 Metric Tons**, outperforming baseline linear specifications.
- **Feature Insights:** SHAP analysis revealed that `district_capacity` emerged as the most important predictive feature, capturing regional agricultural infrastructure and baseline productivity.

## REPOSITORY STRUCTURE
- `model_script.ipynb`: Main executable pipeline.
- `wheat_2024.xlsx`: Official district-level predictions for 2024.
- `research_summary.pdf`: 2-page research memo detailing model specification and policy implications.
- `gee_extraction.js`: (Bonus) Google Earth Engine script for extracting high-resolution monthly covariates.
- `forecast_map.html`: Interactive Choropleth forecast map.

## HOW TO RUN
1. **Install Dependencies:**
   Open your terminal and install the required libraries by running:
   ```bash
   pip install numpy pandas matplotlib seaborn scikit-learn xgboost lightgbm catboost shap openpyxl
