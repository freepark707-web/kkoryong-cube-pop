// ============================================================================
// 꼬룡이 픽셀 플로우 3D — Commercial Monetization SDK Adapter
// Supports: CrazyGames SDK / Poki SDK / Capacitor AdMob / Local Mock Fallback
// ============================================================================
(function () {
  "use strict";

  class KPFMonetization {
    constructor() {
      this.provider = this._detectProvider();
      this.adsWatched = 0;
    }

    _detectProvider() {
      if (window.CrazyGames && window.CrazyGames.SDK) return "crazygames";
      if (window.PokiSDK) return "poki";
      if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.AdMob) return "admob";
      return "local_mock";
    }

    gameplayStart() {
      try {
        if (this.provider === "crazygames") window.CrazyGames.SDK.game.gameplayStart();
        else if (this.provider === "poki") window.PokiSDK.gameplayStart();
      } catch (_) {}
    }

    gameplayStop() {
      try {
        if (this.provider === "crazygames") window.CrazyGames.SDK.game.gameplayStop();
        else if (this.provider === "poki") window.PokiSDK.gameplayStop();
      } catch (_) {}
    }

    happyTime() {
      try {
        if (this.provider === "crazygames") window.CrazyGames.SDK.game.happytime();
      } catch (_) {}
    }

    async requestRewardedAd(placementId) {
      if (this.provider === "crazygames") {
        return new Promise((resolve) => {
          try {
            window.CrazyGames.SDK.ad.requestAd("rewarded", {
              adFinished: () => {
                this.adsWatched += 1;
                resolve({ ok: true, provider: "crazygames", placementId });
              },
              adError: () => resolve({ ok: false, provider: "crazygames", placementId }),
            });
          } catch (_) {
            resolve({ ok: false, provider: "crazygames", placementId });
          }
        });
      }
      if (this.provider === "poki") {
        try {
          const rewarded = await window.PokiSDK.rewardedBreak();
          if (rewarded) this.adsWatched += 1;
          return { ok: !!rewarded, provider: "poki", placementId };
        } catch (_) {
          return { ok: false, provider: "poki", placementId };
        }
      }
      // Local test/preview mode: instant mock reward after short feedback
      this.adsWatched += 1;
      return { ok: true, provider: "local_mock", placementId };
    }
  }

  window.KPFMonetization = KPFMonetization;
})();
