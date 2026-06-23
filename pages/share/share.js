const { getAnyScenarioById } = require('../../data/scenarios');
const { getScenarioProgress } = require('../../utils/storage');

function isHidden(progress, item) {
  const hidden = progress.hiddenItemIds || progress.disabledItems || [];
  return hidden.indexOf(item.id) >= 0 || hidden.indexOf(item.name) >= 0;
}

function buildGroups(scenario, progress) {
  if (!scenario) return [];
  const customItems = progress.customItems || [];
  return scenario.groups.map((group) => {
    const defaultItems = group.items
      .filter((item) => !isHidden(progress, item))
      .map((item) => ({ ...item, checked: Boolean(progress.checked[item.id] || progress.checked[item.name]) }));
    const customForGroup = customItems
      .filter((item) => item.categoryTitle === group.title)
      .map((item) => ({ ...item, checked: Boolean(progress.checked[item.id]) }));
    return {
      ...group,
      items: defaultItems.concat(customForGroup)
    };
  });
}

function flattenItems(groups) {
  return groups.reduce((list, group) => list.concat(group.items), []);
}

function drawWrappedText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
  const chars = String(text || '').split('');
  let line = '';
  let lines = 0;
  for (let i = 0; i < chars.length; i += 1) {
    const test = line + chars[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, y);
      y += lineHeight;
      line = chars[i];
      lines += 1;
      if (lines >= maxLines) return y;
    } else {
      line = test;
    }
  }
  if (line && lines < maxLines) {
    ctx.fillText(line, x, y);
    y += lineHeight;
  }
  return y;
}

Page({
  data: {
    scenarioId: '',
    scenario: null,
    doneCount: 0,
    totalCount: 0,
    remainingCount: 0,
    percent: 0,
    pendingItems: [],
    allPendingItems: []
  },

  onLoad(query) {
    this.setData({ scenarioId: query.id || '' });
    this.refresh();
  },

  onShareAppMessage() {
    const name = this.data.scenario ? this.data.scenario.name : '生活清单';
    return {
      title: `我生成了「${name}」清单`,
      path: `/pages/checklist/checklist?id=${this.data.scenarioId}`
    };
  },

  refresh() {
    const scenario = getAnyScenarioById(this.data.scenarioId);
    if (!scenario) {
      this.setData({ scenario: null });
      return;
    }
    const progress = getScenarioProgress(scenario.id);
    const allItems = flattenItems(buildGroups(scenario, progress));
    const doneCount = allItems.filter((item) => item.checked).length;
    const pendingItems = allItems.filter((item) => !item.checked);
    const totalCount = allItems.length;
    this.setData({
      scenario,
      doneCount,
      totalCount,
      remainingCount: pendingItems.length,
      percent: totalCount ? Math.round((doneCount / totalCount) * 100) : 0,
      pendingItems: pendingItems.slice(0, 8),
      allPendingItems: pendingItems
    });
  },

  summaryText() {
    const scenario = this.data.scenario;
    const pending = this.data.allPendingItems.slice(0, 12).map((item, index) => `${index + 1}. ${item.name}`).join('\n');
    return `清单小帮手：${scenario.name}\n已完成 ${this.data.doneCount}/${this.data.totalCount}，进度 ${this.data.percent}%\n${pending ? `未完成重点项：\n${pending}` : '全部准备完成。'}`;
  },

  onCopyText() {
    wx.setClipboardData({
      data: this.summaryText(),
      success: () => wx.showToast({ title: '已复制' })
    });
  },

  onSaveImage() {
    const scenario = this.data.scenario;
    if (!scenario) return;
    const ctx = wx.createCanvasContext('shareCanvas', this);
    ctx.setFillStyle('#f7f3ea');
    ctx.fillRect(0, 0, 750, 1100);
    ctx.setFillStyle('#fffdf8');
    ctx.fillRect(42, 42, 666, 1016);

    ctx.setFillStyle('#2d6b58');
    ctx.fillRect(42, 42, 666, 16);
    ctx.setFillStyle('#756b5e');
    ctx.setFontSize(28);
    ctx.fillText('清单小帮手', 82, 116);

    ctx.setFillStyle('#22312e');
    ctx.setFontSize(54);
    ctx.fillText(scenario.name, 82, 188);

    ctx.setFillStyle('#756b5e');
    ctx.setFontSize(28);
    let y = drawWrappedText(ctx, scenario.summary, 82, 244, 560, 40, 2);

    ctx.setFillStyle('#eef5ef');
    ctx.fillRect(82, y + 26, 586, 144);
    ctx.setFillStyle('#22312e');
    ctx.setFontSize(44);
    ctx.fillText(`${this.data.doneCount}`, 128, y + 92);
    ctx.fillText(`${this.data.remainingCount}`, 328, y + 92);
    ctx.fillText(`${this.data.percent}%`, 514, y + 92);
    ctx.setFillStyle('#756b5e');
    ctx.setFontSize(24);
    ctx.fillText('已完成', 128, y + 130);
    ctx.fillText('待确认', 328, y + 130);
    ctx.fillText('进度', 514, y + 130);

    y += 226;
    ctx.setFillStyle('#22312e');
    ctx.setFontSize(34);
    ctx.fillText(this.data.pendingItems.length ? '未完成重点项' : '全部准备完成', 82, y);
    y += 52;

    ctx.setFillStyle('#3f4b48');
    ctx.setFontSize(28);
    if (this.data.pendingItems.length) {
      this.data.pendingItems.slice(0, 10).forEach((item, index) => {
        y = drawWrappedText(ctx, `${index + 1}. ${item.name}`, 82, y, 560, 42, 1);
      });
    } else {
      ctx.fillText('可以放心出发或开始办理了。', 82, y);
    }

    ctx.setFillStyle('#756b5e');
    ctx.setFontSize(24);
    ctx.fillText('打开微信小程序，搜索「清单小帮手」', 82, 1008);
    ctx.draw(false, () => {
      wx.canvasToTempFilePath({
        canvasId: 'shareCanvas',
        width: 750,
        height: 1100,
        destWidth: 750,
        destHeight: 1100,
        success: (res) => {
          wx.saveImageToPhotosAlbum({
            filePath: res.tempFilePath,
            success: () => wx.showToast({ title: '已保存' }),
            fail: () => wx.showToast({ title: '保存失败，请检查相册权限', icon: 'none' })
          });
        },
        fail: () => wx.showToast({ title: '生成图片失败', icon: 'none' })
      }, this);
    });
  },

  onBack() {
    wx.navigateBack();
  }
});
