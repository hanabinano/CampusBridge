<script setup lang="ts">
import { Clock3, Map, MapPin } from '@lucide/vue'
import { schoolName, mainCampus } from '@/constants/campus'
import { campusClock } from '@/composables/presentation'
import cover from '@/assets/campus/campus-spring.webp'
import portrait from '@/assets/campus/campus-spring-mobile.webp'
import GlobalSearch from '@/components/shared/GlobalSearch.vue'

defineProps<{ now: number }>()
defineEmits<{ map: [] }>()
</script>

<template>
  <header class="campus-hero">
    <picture>
      <source media="(max-width: 680px)" :srcset="portrait" />
      <img :src="cover" alt="" width="2172" height="724" fetchpriority="high" />
    </picture>
    <div class="campus-hero__content">
      <div class="campus-emblem" aria-hidden="true">
        <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.8">
          <path d="M5 34V19l19-9 14 5v8l5 2v10l-18 4zm19-24v29m0-19 14 3m-14-8 14 4M5 24l19-9M5 29l19-9m0 7 19 2M6 34l18-3 19 2" />
          <path d="M10 28v5m5-6v5m5-7v6m9-10v6m4-5v6m5-5v6" />
        </svg>
      </div>
      <h1><span>发现校园</span>{{ schoolName }}</h1>
      <p class="campus-hero__location">
        <MapPin :size="16" aria-hidden="true" /> 邯郸 · {{ mainCampus }}
        <Clock3 :size="15" aria-hidden="true" /> <time class="tabular" aria-label="北京时间">{{ campusClock(now) }}</time>
      </p>
      <p class="campus-hero__description">在精工湖畔约一场夜跑，去图书馆找个自习搭子。<br />看看同学们在聊什么，有哪些忙可以顺手帮上。</p>
      <div class="campus-hero__actions">
        <GlobalSearch class="campus-search" />
        <button type="button" aria-haspopup="dialog" @click="$emit('map')">
          <Map :size="17" aria-hidden="true" />3D 校园地图
        </button>
      </div>
    </div>
  </header>
</template>

<style scoped>
.campus-hero {
  position: relative;
  display: grid;
  align-items: center;
  min-height: clamp(516px, 66svh, 656px);
  padding: calc(var(--header-offset, 62px) + 34px) 0 54px;
  color: #fff;
  background: #714e6c;
}
.campus-hero picture, .campus-hero picture::after, .campus-hero picture::before {
  position: absolute;
  inset: 0;
  pointer-events: none;
}
.campus-hero img { width: 100%; height: 100%; object-fit: cover; object-position: 74% center; }
.campus-hero picture::before {
  content: '';
  backdrop-filter: blur(8px);
  mask-image: linear-gradient(90deg, black 21%, #0009 41%, transparent 62%);
}
.campus-hero picture::after {
  content: '';
  background:
    linear-gradient(180deg, rgb(27 16 39 / 32%), transparent 22%),
    linear-gradient(90deg, #2d152f84, #38183e85 30%, #38183e52 47%, transparent 69%);
}
.campus-hero__content {
  position: relative;
  z-index: 3;
  width: var(--campus-width);
  margin-inline: auto;
  text-shadow: 0 2px 15px #21082824;
}
.campus-emblem {
  display: grid;
  place-items: center;
  width: 56px;
  height: 56px;
  border: 1px solid #ffffff70;
  border-radius: 50%;
  background: #ffffff1f;
  backdrop-filter: blur(16px);
  margin-bottom: 22px;
}
.campus-emblem svg { width: 37px; }
.campus-hero h1 {
  font-size: clamp(44px, 4vw, 62px);
  letter-spacing: -.035em;
  line-height: 1.16;
  margin: 0;
  font-weight: 760;
  color: inherit;
}
.campus-hero h1 span {
  display: block;
  font-size: .5em;
  letter-spacing: .025em;
  color: #ffffffcc;
  margin-bottom: 6px;
  font-weight: 550;
}
.campus-hero__location {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 15px;
  font-weight: 500;
  line-height: 1.5;
  margin: 16px 0 0;
  color: #ffffffe8;
}
.campus-hero__location svg + svg { margin-left: 12px; }
.campus-hero__description {
  width: min(100%, 418px);
  border-top: 1px solid #ffffff47;
  margin: 22px 0;
  padding-top: 20px;
  font-size: 16px;
  line-height: 1.75;
  font-weight: 450;
  text-wrap: pretty;
}
.campus-hero__actions {
  display: flex;
  align-items: center;
  gap: 10px;
  width: min(100%, 418px);
  text-shadow: none;
}
.campus-search {
  height: 43px;
  padding-inline: 16px 7px;
  background: #ffffff26;
  border: 1px solid #ffffff57;
  border-radius: 40px;
  backdrop-filter: blur(18px);
  color: var(--color-text);
}
.campus-search:focus-within { border-color: white; box-shadow: 0 0 0 2px #ffffff33; }
.campus-search :deep(.global-search__input),
.campus-search :deep(.global-search__icon-btn) { color: white; }
.campus-search :deep(.global-search__input::placeholder) { color: #ffffffe0; }
.campus-search :deep(.global-search__icon-btn:hover) { background: #ffffff26; }
.campus-search :deep(.global-search__menu) { border-radius: 16px; }
.campus-hero__actions > button {
  display: inline-flex;
  flex: none;
  justify-content: center;
  align-items: center;
  gap: 8px;
  border: none;
  background: #fff;
  color: #221f26;
  height: 43px;
  padding: 0 19px;
  border-radius: 40px;
  font-weight: 650;
  font-size: 14px;
  box-shadow: 0 2px 6px #23112714;
  transition: background .18s, color .18s;
}
.campus-hero__actions > button:hover { background: #f9ecff; color: var(--color-brand); }
@media (max-width: 920px) {
  .campus-hero img { object-position: 63% center; }
  .campus-hero__description, .campus-hero__actions { max-width: 382px; }
}
@media (min-width: 681px) and (max-width: 1040px) {
  .campus-hero picture::after {
    background:
      linear-gradient(180deg, #1e142b5c, transparent 26%),
      linear-gradient(90deg, #29132e8c, #33183d8c 39%, transparent 75%);
  }
}
@media (max-width: 680px) {
  .campus-hero {
    min-height: clamp(494px, 64svh, 590px);
    align-items: end;
    padding-block: calc(var(--header-offset, 62px) + 32px) 38px;
  }
  .campus-hero picture::before { display: none; }
  .campus-hero picture::after {
    background:
      linear-gradient(180deg, #210c326b, transparent 22%, #14082722 36%, #271131be),
      linear-gradient(90deg, #371b4280, transparent 87%);
  }
  .campus-hero img { object-position: 58% center; }
  .campus-hero__content { width: calc(100% - 44px); }
  .campus-emblem { width: 46px; height: 46px; margin-bottom: 18px; }
  .campus-emblem svg { width: 31px; }
  .campus-hero h1 { font-size: clamp(34px, 9.5vw, 46px); }
  .campus-hero__location { font-size: 13px; margin-top: 12px; }
  .campus-hero__description { font-size: 14px; line-height: 1.72; padding-top: 16px; margin-block: 18px; text-wrap: balance; }
  .campus-hero__description br { display: none; }
  .campus-hero__actions { gap: 8px; }
  .campus-search { padding-inline: 12px 4px; }
  .campus-search :deep(.global-search__input) { font-size: 16px; }
  .campus-search :deep(.global-search__input::placeholder) { font-size: 13px; }
  .campus-hero__actions > button { padding-inline: 14px; gap: 6px; font-size: 13px; }
}
@media (max-width: 360px) {
  .campus-hero__content { width: calc(100% - 32px); }
  .campus-hero__description { font-size: 13px; }
  .campus-hero__actions > button { padding-inline: 11px; }
}
</style>
