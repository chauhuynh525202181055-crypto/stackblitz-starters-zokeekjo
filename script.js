/* =====================================================
   TikTok Shop Affiliate · BI Dashboard — script.js
   Data-driven: all values come from data.json or
   from a user-uploaded JSON file.
   ===================================================== */

'use strict';

/* ── Module-level state ── */
var DB = {};          // active dataset
var CHARTS = {};      // Chart.js instances

/* ─────────────────────────────────────────────────────
   1. DATA LOADING
───────────────────────────────────────────────────── */

/**
 * Fetch data.json (same directory). Falls back gracefully.
 */
function loadData() {
  showLoading(true);
  fetch('data.json')
    .then(function(res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    })
    .then(function(json) {
      applyData(json);
      showLoading(false);
    })
    .catch(function(err) {
      console.warn('Could not load data.json:', err);
      showLoading(false);
      showToast('Không tải được data.json. Hãy upload file JSON.', 'error');
    });
}

/**
 * Handle user file upload via <input type="file">.
 */
function uploadJsonFile(event) {
  var file = event.target.files[0];
  if (!file) return;
  if (!file.name.endsWith('.json')) {
    showToast('Vui lòng chọn file .json', 'error');
    return;
  }
  var reader = new FileReader();
  reader.onload = function(e) {
    try {
      var json = JSON.parse(e.target.result);
      applyData(json);
      showToast('✓ Đã tải dữ liệu từ ' + file.name, 'success');
    } catch (err) {
      showToast('JSON không hợp lệ: ' + err.message, 'error');
    }
  };
  reader.readAsText(file);
  // Reset so the same file can be re-uploaded
  event.target.value = '';
}

/**
 * Store data and trigger full re-render.
 */
function applyData(json) {
  DB = json;
  renderAll();
}

/* ─────────────────────────────────────────────────────
   2. MASTER RENDER
───────────────────────────────────────────────────── */

function renderAll() {
  renderMeta();
  renderNSM();
  renderKPIs();
  renderInsights();
  renderCharts();
  renderContentTable();
  renderHeatmap();
  renderOperationalKPIs();
  renderBankReconTable();
  renderOperationalCharts();
  renderAlerts();
}

/* ─────────────────────────────────────────────────────
   3. META / HEADER
───────────────────────────────────────────────────── */

function renderMeta() {
  var m = DB.meta || {};
  setText('meta-period', m.period_label || '');
  setText('meta-sub', (m.period || '') + ' · Creator Commission Management · Dữ liệu thực tế');
}

/* ─────────────────────────────────────────────────────
   4. NSM BANNER
───────────────────────────────────────────────────── */

function renderNSM() {
  var s = DB.summary || {};
  var m = DB.meta   || {};
  setText('nsm-gmv',  fmtTr(s.gmv) + ' triệu VND');
  setText('nsm-rate', (s.commission_rate || 0).toFixed(2) + '%');
  setText('nsm-rate-calc', fmtTr(s.commission) + 'M ÷ ' + fmtTr(s.gmv) + 'M');
  setText('nsm-desc-text', m.nsm_description || '');
  setText('nsm-label-text', m.nsm_label || 'Actual Commission Base');
}

/* ─────────────────────────────────────────────────────
   5. KPI CARDS — EXECUTIVE
───────────────────────────────────────────────────── */

function renderKPIs() {
  var s = DB.summary || {};

  // GMV
  setText('kpi-gmv-val',  fmtTr(s.gmv));
  setText('kpi-gmv-chg',  formatChange(s.gmv_change));
  setText('kpi-gmv-ctx',  s.gmv_note || '');
  setChgClass('kpi-gmv-chg-el', s.gmv_change);

  // Commission
  setText('kpi-comm-val', fmtTr(s.commission));
  setText('kpi-comm-chg', formatChange(s.commission_change));
  setText('kpi-comm-ctx', 'Rate hiệu quả: ' + (s.commission_rate || 0).toFixed(2) + '% GMV');
  setChgClass('kpi-comm-chg-el', s.commission_change);

  // Orders
  setText('kpi-ord-val',  fmtNum(s.orders));
  setText('kpi-ord-chg',  formatChange(s.orders_change));
  setText('kpi-ord-ctx',  s.orders_note || '');
  setChgClass('kpi-ord-chg-el', s.orders_change);

  // Refund Rate
  setText('kpi-ref-val',  (s.refund_rate || 0).toFixed(2));
  setText('kpi-ref-chg',  s.refund_alert || '');
  setText('kpi-ref-ctx',  s.refund_note  || '');

  // Creators
  setText('kpi-cr-val',  s.active_creators || 0);
  setText('kpi-cr-ctx',  s.creators_note   || '');
}

/* ─────────────────────────────────────────────────────
   6. STRATEGIC INSIGHTS
───────────────────────────────────────────────────── */

function renderInsights() {
  var list = DB.insights || [];
  var container = document.getElementById('insights-list');
  if (!container) return;

  var iconBgMap = {
    danger:  { bg: '#FEE2E2', color: '#DC2626' },
    warning: { bg: '#FEF3C7', color: '#D97706' },
    success: { bg: '#ECFDF5', color: '#059669' },
    info:    { bg: '#EFF6FF', color: '#1D4ED8' }
  };

  container.innerHTML = list.map(function(item) {
    var style = iconBgMap[item.type] || iconBgMap.info;
    return [
      '<div class="insight-item">',
        '<div class="insight-ico" style="background:' + style.bg + ';">',
          '<i class="ti ' + item.icon + '" style="color:' + style.color + ';"></i>',
        '</div>',
        '<div>',
          '<div class="insight-body">' + item.body + '</div>',
          '<div class="insight-act" style="color:' + (item.action_color || style.color) + ';">' + item.action + '</div>',
        '</div>',
      '</div>'
    ].join('');
  }).join('');
}

/* ─────────────────────────────────────────────────────
   7. CHARTS
───────────────────────────────────────────────────── */

function renderCharts() {
  renderTrendChart();
  renderCreatorChart();
  renderCreatorShareChart();
  renderContentChart();
  renderShopChart();
}

function renderTrendChart() {
  var trend  = DB.trend || [];
  var labels = trend.map(function(d) { return d.month; });
  var gmv    = trend.map(function(d) { return d.gmv;   });
  var comm   = trend.map(function(d) { return d.commission; });

  destroyChart('trend');
  var ctx = getCtx('trendChart');
  if (!ctx) return;

  CHARTS.trend = new Chart(ctx, {
    type: 'line',
    data: {
      labels: labels,
      datasets: [
        {
          label: 'GMV (tr VND)', data: gmv,
          borderColor: '#2563EB', backgroundColor: 'rgba(37,99,235,.07)',
          fill: true, tension: .35, pointRadius: 5,
          pointBackgroundColor: '#2563EB', borderWidth: 2.5, yAxisID: 'y'
        },
        {
          label: 'Commission (tr VND)', data: comm,
          borderColor: '#16A34A', backgroundColor: 'rgba(22,163,74,.07)',
          fill: true, tension: .35, pointRadius: 5,
          pointBackgroundColor: '#16A34A', borderWidth: 2.5,
          borderDash: [6,3], yAxisID: 'y1'
        }
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: function(c) { return c.dataset.label + ': ' + c.raw.toFixed(1) + ' tr VND'; } } }
      },
      scales: {
        y:  { type: 'linear', position: 'left',  ticks: { callback: function(v) { return v + 'tr'; }, font: { size: 10 }, color: '#9CA3AF' }, grid: { color: 'rgba(0,0,0,.04)' } },
        y1: { type: 'linear', position: 'right', ticks: { callback: function(v) { return v + 'tr'; }, font: { size: 10 }, color: '#16A34A' }, grid: { drawOnChartArea: false } },
        x:  { ticks: { font: { size: 11 }, color: '#6B7280' }, grid: { display: false } }
      }
    }
  });
}

function renderCreatorChart() {
  var creators = DB.creators || [];
  var labels = creators.map(function(c) { return c.name; });
  var values = creators.map(function(c) { return c.commission; });
  var colors = ['#1E3A8A', '#3B82F6', '#BFDBFE', '#93C5FD', '#DBEAFE'];

  destroyChart('creator');
  var ctx = getCtx('creatorChart');
  if (!ctx) return;

  CHARTS.creator = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: labels,
      datasets: [{
        label: 'Commission (tr VND)', data: values,
        backgroundColor: creators.map(function(_, i) { return colors[i] || colors[colors.length - 1]; }),
        borderRadius: 5, barThickness: 22
      }]
    },
    options: {
      indexAxis: 'y', responsive: true, maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: function(c) { return 'Commission: ' + c.raw.toFixed(1) + ' triệu VND'; } } }
      },
      scales: {
        x: { ticks: { callback: function(v) { return v + 'tr'; }, font: { size: 10 }, color: '#9CA3AF' }, grid: { color: 'rgba(0,0,0,.04)' } },
        y: { ticks: { font: { size: 11 }, color: '#374151' }, grid: { display: false } }
      }
    }
  });

  renderCreatorTable();
  renderConcentrationRisk();
}

function renderCreatorTable() {
  var creators = DB.creators || [];
  var badgeClass = ['b-err', 'b-warn', ''];
  var tbody = document.getElementById('creator-table-body');
  if (!tbody) return;

  tbody.innerHTML = creators.map(function(c, i) {
    var bc = badgeClass[i] || '';
    var style = bc ? '' : 'style="background:#F3F4F6;color:#6B7280;"';
    return [
      '<tr>',
        '<td style="font-weight:500;' + (i === creators.length - 1 ? 'color:#9CA3AF;' : '') + '">' + c.name + '</td>',
        '<td style="text-align:right;font-weight:600;' + (i === creators.length - 1 ? 'color:#9CA3AF;' : '') + '">' + c.commission.toFixed(1) + 'M</td>',
        '<td style="text-align:right;"><span class="badge ' + bc + '" ' + style + '>' + c.share.toFixed(1) + '%</span></td>',
      '</tr>'
    ].join('');
  }).join('');
}

function renderConcentrationRisk() {
  var creators = DB.creators || [];
  var hhi      = DB.hhi_index || 0;
  var top2Share = creators.slice(0, 2).reduce(function(sum, c) { return sum + c.share; }, 0);
  var segment1  = creators[0] ? creators[0].share.toFixed(1) : 0;
  var segment2  = creators[1] ? creators[1].share.toFixed(1) : 0;

  var barEl = document.getElementById('conc-bar');
  if (barEl) {
    barEl.innerHTML =
      '<div style="background:#DC2626;width:' + segment1 + '%;"></div>' +
      '<div style="background:#F97316;width:' + segment2 + '%;"></div>' +
      '<div style="background:#E5E7EB;flex:1;"></div>';
  }
  setText('conc-hhi',  'HHI Index: ' + hhi.toFixed(3) + ' (Cực cao)');
  setText('conc-text', segment1 + '% + ' + segment2 + '% = ' + top2Share.toFixed(1) + '% · Ngưỡng an toàn HHI < 0.25');
}

function renderCreatorShareChart() {
  var creators = DB.creators || [];
  var labels = creators.map(function(c) { return c.name; });
  var values = creators.map(function(c) { return c.share; });
  var colors = ['#1E3A8A', '#3B82F6', '#D1D5DB', '#93C5FD'];

  destroyChart('creatorShare');
  var ctx = getCtx('creatorShareChart');
  if (!ctx) return;

  CHARTS.creatorShare = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: labels,
      datasets: [{
        data: values,
        backgroundColor: creators.map(function(_, i) { return colors[i] || '#E5E7EB'; }),
        borderColor: '#fff', borderWidth: 3, hoverOffset: 5
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false, cutout: '68%',
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: function(c) { return c.label + ': ' + c.raw + '%'; } } }
      }
    }
  });
}

function renderContentChart() {
  var types  = DB.content_types || [];
  var labels = types.map(function(t) { return t.type; });
  var gmvs   = types.map(function(t) { return (t.gmv / 1000).toFixed(3) * 1; });  // billions
  var comms  = types.map(function(t) { return t.commission; });

  destroyChart('content');
  var ctx = getCtx('contentChart');
  if (!ctx) return;

  CHARTS.content = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: labels,
      datasets: [
        { label: 'GMV (tỷ VND)', data: gmvs, backgroundColor: 'rgba(37,99,235,.8)', borderRadius: 4, yAxisID: 'y'  },
        { label: 'Commission (tr VND)', data: comms, backgroundColor: 'rgba(22,163,74,.8)', borderRadius: 4, yAxisID: 'y1' }
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: function(c) {
          return c.datasetIndex === 0
            ? 'GMV: ' + c.raw.toFixed(3) + ' tỷ VND'
            : 'Commission: ' + c.raw.toFixed(1) + ' tr VND';
        }}}
      },
      scales: {
        y:  { type: 'linear', position: 'left',  ticks: { callback: function(v) { return v + ' tỷ'; }, font: { size: 10 }, color: '#2563EB' }, grid: { color: 'rgba(0,0,0,.04)' } },
        y1: { type: 'linear', position: 'right', ticks: { callback: function(v) { return v + ' tr'; }, font: { size: 10 }, color: '#16A34A' }, grid: { drawOnChartArea: false } },
        x:  { ticks: { font: { size: 11 }, color: '#374151' }, grid: { display: false } }
      }
    }
  });
}

/* ─────────────────────────────────────────────────────
   8. CONTENT TYPE TABLE
───────────────────────────────────────────────────── */

function renderContentTable() {
  var types = DB.content_types || [];
  var tbody = document.getElementById('content-table-body');
  if (!tbody) return;

  var rateStyle = function(rate) {
    if (rate >= 15) return 'b-ok';
    if (rate >= 10) return 'style="background:#F3E8FF;color:#6B21A8;"';
    if (rate >= 8)  return 'b-info';
    return 'style="background:#F3F4F6;color:#6B7280;"';
  };

  tbody.innerHTML = types.map(function(t, i) {
    var isLast = i === types.length - 1;
    var nameColor = ['#2563EB','#16A34A','#6366F1','#9CA3AF'][i] || '#374151';
    var rs = rateStyle(t.rate);
    var badge = rs.startsWith('b-') ? '<span class="badge ' + rs + '">' : '<span class="badge" ' + rs + '>';
    return [
      '<tr>',
        '<td style="font-weight:500;color:' + nameColor + ';">' + t.type + '</td>',
        '<td style="text-align:right;' + (isLast ? 'color:#9CA3AF;' : '') + '">' + fmtNum(t.gmv) + 'M</td>',
        '<td style="text-align:right;' + (isLast ? 'color:#9CA3AF;' : '') + '">' + t.commission.toFixed(1) + 'M</td>',
        '<td style="text-align:right;">' + badge + t.rate.toFixed(1) + '%</span></td>',
        '<td style="text-align:right;' + (isLast ? 'color:#9CA3AF;' : '') + '">' + fmtNum(t.orders) + '</td>',
      '</tr>'
    ].join('');
  }).join('');
}

function renderShopChart() {
  var shops  = (DB.shops || []).slice(0, 8);
  var labels = shops.map(function(s) { return s.name; });
  var values = shops.map(function(s) { return s.commission; });
  var palette = ['#1E3A8A','#2563EB','#3B82F6','#3B82F6','#60A5FA','#60A5FA','#93C5FD','#93C5FD'];

  destroyChart('shop');
  var ctx = getCtx('shopChart');
  if (!ctx) return;

  CHARTS.shop = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: labels,
      datasets: [{
        label: 'Commission (tr VND)', data: values,
        backgroundColor: shops.map(function(_, i) { return palette[i] || '#DBEAFE'; }),
        borderRadius: 4, barThickness: 16
      }]
    },
    options: {
      indexAxis: 'y', responsive: true, maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: function(c) { return 'Commission: ' + c.raw.toFixed(1) + ' triệu VND'; } } }
      },
      scales: {
        x: { ticks: { callback: function(v) { return v + ' tr'; }, font: { size: 10 }, color: '#9CA3AF' }, grid: { color: 'rgba(0,0,0,.04)' } },
        y: { ticks: { font: { size: 10 }, color: '#374151' }, grid: { display: false } }
      }
    }
  });
}

/* ─────────────────────────────────────────────────────
   9. RISK HEATMAP
───────────────────────────────────────────────────── */

function renderHeatmap() {
  var risk = DB.risk_monitoring || [];
  var container = document.getElementById('heatmapContainer');
  if (!container || !risk.length) return;

  function rateColor(r) {
    if (r < 0.15) return { bg: '#D1FAE5', color: '#065F46' };
    if (r < 0.30) return { bg: '#FEF3C7', color: '#92400E' };
    return { bg: '#FEE2E2', color: '#991B1B' };
  }

  var maxOrders = Math.max.apply(null, risk.map(function(r) { return r.orders; }));
  var maxGmv    = Math.max.apply(null, risk.map(function(r) { return r.gmv;    }));

  var html = '<div>';
  // Header
  html += '<div style="display:flex;gap:5px;margin-bottom:5px;">';
  html += '<div style="width:72px;font-size:10px;color:#9CA3AF;"></div>';
  risk.forEach(function(r) {
    html += '<div style="flex:1;text-align:center;font-size:11px;font-weight:500;color:#6B7280;">' + r.month + '</div>';
  });
  html += '</div>';

  // Refund Rate row
  html += '<div class="hm-row"><div class="hm-label">Refund %</div>';
  risk.forEach(function(r) {
    var c = rateColor(r.refund_rate);
    html += '<div class="hm-cell" style="background:' + c.bg + ';color:' + c.color + ';">' + r.refund_rate.toFixed(2) + '%</div>';
  });
  html += '</div>';

  // Orders row
  html += '<div class="hm-row"><div class="hm-label">Đơn (k)</div>';
  risk.forEach(function(r) {
    var intensity = (r.orders / maxOrders) * 0.45 + 0.08;
    html += '<div class="hm-cell" style="background:rgba(50,102,173,' + intensity.toFixed(2) + ');color:#1E3A8A;">';
    html += r.orders >= 1000 ? (r.orders / 1000).toFixed(1) + 'k' : r.orders;
    html += '</div>';
  });
  html += '</div>';

  // GMV row
  html += '<div class="hm-row"><div class="hm-label">GMV (tr)</div>';
  risk.forEach(function(r) {
    var intensity = (r.gmv / maxGmv) * 0.45 + 0.06;
    html += '<div class="hm-cell" style="background:rgba(37,99,235,' + intensity.toFixed(2) + ');color:#1E3A8A;">' + r.gmv.toFixed(0) + '</div>';
  });
  html += '</div>';

  // Legend
  html += '<div style="display:flex;gap:14px;margin-top:10px;font-size:10px;color:#6B7280;">';
  html += '<span style="display:flex;align-items:center;gap:4px;"><span style="width:10px;height:10px;border-radius:2px;background:#D1FAE5;display:inline-block;"></span>Normal</span>';
  html += '<span style="display:flex;align-items:center;gap:4px;"><span style="width:10px;height:10px;border-radius:2px;background:#FEF3C7;display:inline-block;"></span>Watch</span>';
  html += '<span style="display:flex;align-items:center;gap:4px;"><span style="width:10px;height:10px;border-radius:2px;background:#FEE2E2;display:inline-block;"></span>Alert</span>';
  html += '</div></div>';

  container.innerHTML = html;
}

/* ─────────────────────────────────────────────────────
   10. OPERATIONAL KPIs
───────────────────────────────────────────────────── */

function renderOperationalKPIs() {
  var o = DB.operational_summary || {};
  setText('op-bank-val',       fmtTr(o.total_bank));
  setText('op-bank-ctx',       o.bank_period || '');
  setText('op-recon-val',      (o.recon_accuracy || 100));
  setText('op-pending-val',    '~' + fmtTr(o.pending_t6));
  setText('op-aff-comm-val',   fmtTr(o.aff_commission_total));
  setText('op-aff-comm-chg',   'AFF6 T6: +' + (o.aff_t6_growth || 0) + '% vs AFF5');
  setText('op-aff-comm-ctx',   'AFF6 = ' + (o.aff6_share || 0) + '% tổng AFF commission');
  setText('op-campaigns-val',  o.active_aff_campaigns || 0);
}

/* ─────────────────────────────────────────────────────
   11. BANK RECONCILIATION TABLE
───────────────────────────────────────────────────── */

function renderBankReconTable() {
  var rows = DB.bank_reconciliation || [];
  var tbody = document.getElementById('reconTableBody');
  if (!tbody) return;

  var totalBank = 0, totalIC = 0, totalAFF = 0;

  var html = rows.map(function(row) {
    var total = row.ic + row.aff;
    var diff  = row.bank - total;
    var ok    = Math.abs(diff) < 10;
    totalBank += row.bank; totalIC += row.ic; totalAFF += row.aff;
    var isPartial = row.period.includes('partial') || row.period.includes('⚠');
    var rowStyle  = isPartial ? 'style="color:#D97706;"' : '';
    return [
      '<tr ' + rowStyle + '>',
        '<td>' + row.period + '</td>',
        '<td>' + fmtVND(row.bank) + '</td>',
        '<td>' + fmtVND(row.ic)   + '</td>',
        '<td>' + fmtVND(row.aff)  + '</td>',
        '<td>' + fmtVND(total)    + '</td>',
        '<td style="font-weight:600;color:' + (ok ? '#059669' : '#DC2626') + ';">' + (diff === 0 ? '0' : fmtVND(diff)) + '</td>',
        '<td style="text-align:center;"><span class="badge ' + (ok ? 'b-ok' : 'b-err') + '">' + (ok ? '✓ KHỚP' : '✗ LỆCH') + '</span></td>',
      '</tr>'
    ].join('');
  }).join('');

  tbody.innerHTML = html;

  // Update footer totals
  var totalAll = totalIC + totalAFF;
  setText('recon-foot-bank',  fmtVND(totalBank));
  setText('recon-foot-ic',    fmtVND(totalIC));
  setText('recon-foot-aff',   fmtVND(totalAFF));
  setText('recon-foot-total', fmtVND(totalAll));
  setText('recon-foot-diff',  fmtVND(totalBank - totalAll));
}

/* ─────────────────────────────────────────────────────
   12. OPERATIONAL CHARTS
───────────────────────────────────────────────────── */

function renderOperationalCharts() {
  renderPayoutChart();
  renderAFFChart();
  renderTreemap();
  renderCreatorPayoutTable();
}

function renderPayoutChart() {
  var data   = DB.payout_trend || [];
  var labels = data.map(function(d) { return d.period; });
  var bank   = data.map(function(d) { return d.bank;   });
  var tiktok = data.map(function(d) { return d.tiktok; });

  destroyChart('payout');
  var ctx = getCtx('payoutChart');
  if (!ctx) return;

  CHARTS.payout = new Chart(ctx, {
    type: 'line',
    data: {
      labels: labels,
      datasets: [
        { label: 'Bank received', data: bank,   borderColor: '#2563EB', backgroundColor: 'rgba(37,99,235,.06)', fill: true, tension: .25, pointRadius: 6, borderWidth: 2.5 },
        { label: 'TikTok payout', data: tiktok, borderColor: '#6B7280', borderDash: [7,4], tension: .25, pointRadius: 4, pointStyle: 'triangle', borderWidth: 2 }
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: function(c) { return c.dataset.label + ': ' + c.raw.toFixed(1) + ' triệu VND'; } } }
      },
      scales: {
        y: { ticks: { callback: function(v) { return v + ' tr'; }, font: { size: 10 }, color: '#9CA3AF' }, grid: { color: 'rgba(0,0,0,.04)' } },
        x: { ticks: { font: { size: 10 }, color: '#6B7280', maxRotation: 0 }, grid: { display: false } }
      }
    }
  });
}

function renderAFFChart() {
  var campaigns = DB.aff_campaigns || [];
  var labels = campaigns.map(function(c) { return c.id; });
  var values = campaigns.map(function(c) { return c.commission; });
  var maxVal = Math.max.apply(null, values);
  var bgColors = campaigns.map(function(c) { return c.commission === maxVal ? '#1E3A8A' : c.commission > 1 ? '#3B82F6' : '#DBEAFE'; });

  destroyChart('aff');
  var ctx = getCtx('affChart');
  if (!ctx) return;

  CHARTS.aff = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: labels,
      datasets: [{
        label: 'AFF Commission (tr VND)', data: values,
        backgroundColor: bgColors, borderRadius: 5
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: function(c) { return 'Commission: ' + c.raw.toFixed(3) + ' triệu VND'; } } }
      },
      scales: {
        y: { ticks: { callback: function(v) { return v + ' tr'; }, font: { size: 10 }, color: '#9CA3AF' }, grid: { color: 'rgba(0,0,0,.04)' } },
        x: { ticks: { font: { size: 11 }, color: '#374151' }, grid: { display: false } }
      }
    }
  });
}

function renderTreemap() {
  var creators = DB.creators || [];
  var container = document.getElementById('treemapContainer');
  if (!container) return;

  var palette = ['#1E3A8A', '#3B82F6', '#E5E7EB'];

  var html = '<div class="treemap-wrap">';
  creators.forEach(function(c, i) {
    var isLast = i === creators.length - 1 && c.share < 1;
    var flex   = Math.max(c.share, 0.5);
    var minW   = isLast ? 'min-width:30px;' : '';
    var bg     = palette[i] || '#E5E7EB';
    if (isLast) {
      html += '<div class="tmap-blk" style="flex:' + flex + ';background:' + bg + ';' + minW + '">';
      html += '<div style="font-size:9px;color:#6B7280;writing-mode:vertical-rl;transform:rotate(180deg);">other</div></div>';
    } else {
      html += '<div class="tmap-blk" style="flex:' + flex + ';background:' + bg + ';">';
      html += '<div class="tmap-name" style="color:#fff;">' + c.name + '</div>';
      html += '<div class="tmap-share" style="color:#fff;">' + c.share.toFixed(1) + '%</div>';
      html += '<div class="tmap-val" style="color:rgba(255,255,255,.8);">' + c.commission.toFixed(1) + 'M VND</div>';
      html += '</div>';
    }
  });
  html += '</div>';
  container.innerHTML = html;
}

function renderCreatorPayoutTable() {
  var creators = DB.creators || [];
  var tbody = document.getElementById('creator-payout-body');
  if (!tbody) return;

  var badgeClass = ['b-err', 'b-info', ''];
  tbody.innerHTML = creators.map(function(c, i) {
    var bc = badgeClass[i] || '';
    var style = bc ? '' : 'style="background:#F3F4F6;color:#6B7280;"';
    var isLast = i === creators.length - 1;
    return [
      '<tr>',
        '<td style="font-weight:600;color:' + ['#1E3A8A','#3B82F6','#9CA3AF'][i] + ';">' + c.name + '</td>',
        '<td style="text-align:right;font-weight:600;' + (isLast ? 'color:#9CA3AF;' : '') + '">' + c.commission.toFixed(1) + 'M VND</td>',
        '<td style="text-align:right;"><span class="badge ' + bc + '" ' + style + '>' + c.share.toFixed(1) + '%</span></td>',
        '<td style="text-align:right;' + (isLast ? 'color:#9CA3AF;' : '') + '">' + fmtNum(c.orders) + '</td>',
      '</tr>'
    ].join('');
  }).join('');
}

/* ─────────────────────────────────────────────────────
   13. OPERATIONAL ALERTS
───────────────────────────────────────────────────── */

function renderAlerts() {
  var alerts    = DB.operational_alerts || [];
  var container = document.getElementById('alerts-container');
  if (!container) return;

  var typeMap = {
    red:    { cls: 'ac-red',    titleColor: '#991B1B', bodyColor: '#7F1D1D', actionColor: '#DC2626' },
    orange: { cls: 'ac-orange', titleColor: '#92400E', bodyColor: '#78350F', actionColor: '#D97706' },
    green:  { cls: 'ac-green',  titleColor: '#065F46', bodyColor: '#064E3B', actionColor: '#059669' }
  };

  container.innerHTML = alerts.map(function(a) {
    var t = typeMap[a.type] || typeMap.orange;
    return [
      '<div class="alert-card ' + t.cls + '">',
        '<div class="ac-title" style="color:' + t.titleColor + ';">',
          '<i class="ti ' + a.icon + '"></i>' + a.title,
        '</div>',
        '<div class="ac-body" style="color:' + t.bodyColor + ';">' + a.body + '</div>',
        '<div class="ac-action" style="color:' + t.actionColor + ';">' + a.action + '</div>',
      '</div>'
    ].join('');
  }).join('');
}

/* ─────────────────────────────────────────────────────
   14. TAB SWITCHING
───────────────────────────────────────────────────── */

function switchTab(name, btn) {
  ['executive', 'operational'].forEach(function(t) {
    var el = document.getElementById('tab-' + t);
    if (el) el.style.display = (t === name) ? 'block' : 'none';
  });
  document.querySelectorAll('.db-tab').forEach(function(b) {
    b.classList.remove('active');
    b.setAttribute('aria-selected', 'false');
  });
  if (btn) {
    btn.classList.add('active');
    btn.setAttribute('aria-selected', 'true');
  }
  setTimeout(function() {
    Object.values(CHARTS).forEach(function(c) { if (c && c.resize) c.resize(); });
  }, 60);
}

/* ─────────────────────────────────────────────────────
   15. UTILITIES
───────────────────────────────────────────────────── */

function getCtx(id) {
  var el = document.getElementById(id);
  return el ? el.getContext('2d') : null;
}

function destroyChart(key) {
  if (CHARTS[key]) { try { CHARTS[key].destroy(); } catch(e) {} CHARTS[key] = null; }
}

function setText(id, value) {
  var el = document.getElementById(id);
  if (el) el.textContent = value;
}

function setHtml(id, value) {
  var el = document.getElementById(id);
  if (el) el.innerHTML = value;
}

function setChgClass(id, change) {
  var el = document.getElementById(id);
  if (!el) return;
  el.className = 'kpi-chg';
  if (change === null || change === undefined) { el.classList.add('neu'); return; }
  el.classList.add(change > 0 ? 'up' : 'down');
}

function fmtVND(n) {
  return (n || 0).toLocaleString('vi-VN');
}

function fmtNum(n) {
  return (n || 0).toLocaleString('vi-VN');
}

function fmtTr(n) {
  // Format as thousands (triệu) with comma
  if (n === undefined || n === null) return '0';
  return Number(n).toLocaleString('vi-VN', { maximumFractionDigits: 1 });
}

function formatChange(val) {
  if (val === undefined || val === null) return '';
  var prefix = val > 0 ? '+' : '';
  return prefix + val.toFixed(1) + '% T5 vs T4';
}

function showLoading(show) {
  var el = document.getElementById('loading-overlay');
  if (!el) return;
  if (show) {
    el.classList.remove('hidden');
  } else {
    el.classList.add('hidden');
  }
}

function showToast(msg, type) {
  var el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.className = 'toast ' + (type || 'success');
  el.classList.add('show');
  setTimeout(function() { el.classList.remove('show'); }, 3500);
}

/* ─────────────────────────────────────────────────────
   16. BOOTSTRAP
───────────────────────────────────────────────────── */

(function init() {
  // Set initial tab state
  ['executive', 'operational'].forEach(function(t) {
    var el = document.getElementById('tab-' + t);
    if (el) el.style.display = (t === 'executive') ? 'block' : 'none';
  });

  // Wire up file input
  var fileInput = document.getElementById('jsonFileInput');
  if (fileInput) fileInput.addEventListener('change', uploadJsonFile);

  // Load data after Chart.js is available
  setTimeout(loadData, 150);
})();
