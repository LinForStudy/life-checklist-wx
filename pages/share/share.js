const { shareAppMessage, shareTimeline } = require('../../utils/share');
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

function fitText(ctx, text, maxWidth) {
  const source = String(text || '');
  if (ctx.measureText(source).width <= maxWidth) return source;
  let result = source;
  while (result.length && ctx.measureText(result + '...').width > maxWidth) {
    result = result.slice(0, -1);
  }
  return result ? result + '...' : '...';
}

function drawWrappedText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
  const chars = String(text || '').split('');
  let line = '';
  let lines = 0;
  for (let i = 0; i < chars.length; i += 1) {
    const test = line + chars[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      lines += 1;
      if (lines >= maxLines) {
        ctx.fillText(fitText(ctx, line + chars.slice(i).join(''), maxWidth), x, y);
        return y + lineHeight;
      }
      ctx.fillText(line, x, y);
      y += lineHeight;
      line = chars[i];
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

function drawRoundRect(ctx, x, y, width, height, radius, fill) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
  ctx.setFillStyle(fill);
  ctx.fill();
}

function drawProgressBar(ctx, percent, x, y, width, height) {
  const safePercent = Math.max(0, Math.min(100, Number(percent) || 0));
  drawRoundRect(ctx, x, y, width, height, height / 2, '#E7EFE8');
  if (safePercent > 0) {
    drawRoundRect(ctx, x, y, Math.max(height, Math.round(width * safePercent / 100)), height, height / 2, '#14785F');
  }
}

function drawChecklistItem(ctx, text, index, y) {
  drawRoundRect(ctx, 92, y, 566, 44, 14, '#F8F4EB');
  ctx.beginPath();
  ctx.arc(120, y + 22, 13, 0, Math.PI * 2);
  ctx.setFillStyle('#14785F');
  ctx.fill();
  ctx.setFillStyle('#FFFFFF');
  ctx.setFontSize(17);
  ctx.fillText(String(index + 1), index >= 9 ? 114 : 116, y + 28);
  ctx.setFillStyle('#25322F');
  ctx.setFontSize(24);
  ctx.fillText(fitText(ctx, text, 470), 148, y + 30);
  return y + 50;
}

Page({
  onShareAppMessage() {
    return shareAppMessage();
  },

  onShareTimeline() {
    return shareTimeline();
  },

  data: {
    scenarioId: '',
    scenario: null,
    doneCount: 0,
    totalCount: 0,
    remainingCount: 0,
    percent: 0,
    groups: [],
    pendingItems: [],
    allItems: []
  },

  onLoad(query) {
    this.setData({ scenarioId: query.id || '' });
    this.refresh();
  },

  refresh() {
    const scenario = getAnyScenarioById(this.data.scenarioId);
    if (!scenario) {
      this.setData({ scenario: null });
      return;
    }
    const progress = getScenarioProgress(scenario.id);
    const groups = buildGroups(scenario, progress).filter((group) => group.items.length);
    const allItems = flattenItems(groups);
    const doneCount = allItems.filter((item) => item.checked).length;
    const pendingItems = allItems.filter((item) => !item.checked);
    const totalCount = allItems.length;
    this.setData({
      scenario,
      groups,
      doneCount,
      totalCount,
      remainingCount: pendingItems.length,
      percent: totalCount ? Math.round((doneCount / totalCount) * 100) : 0,
      pendingItems,
      allItems
    });
  },

  summaryText() {
    const scenario = this.data.scenario;
    const lines = [
      '青柚清单：' + scenario.name,
      '已完成 ' + this.data.doneCount + '/' + this.data.totalCount + '，进度 ' + this.data.percent + '%',
      ''
    ];
    if (!this.data.groups.length) {
      lines.push('暂无清单项目');
      return lines.join('\n');
    }
    this.data.groups.forEach((group) => {
      lines.push('【' + group.title + '】');
      group.items.forEach((item) => {
        lines.push((item.checked ? '[x] ' : '[ ] ') + item.name);
      });
      lines.push('');
    });
    return lines.join('\n').trim();
  },

  copyShareText(successTitle) {
    wx.setClipboardData({
      data: this.summaryText(),
      success: () => wx.showToast({ title: successTitle || '已复制' })
    });
  },

  onCopyText() {
    this.copyShareText('已复制');
  },

  onSendToFriend() {
    wx.showModal({
      title: '发送完整清单',
      content: '完整清单会复制成文字。发送给朋友后，朋友可在“我的 - 导入清单”中粘贴导入，生成自己的清单。',
      confirmText: '复制清单',
      cancelText: '取消',
      success: (res) => {
        if (!res.confirm) return;
        this.copyShareText('已复制，发给朋友导入即可');
      }
    });
  },

  onSaveImage() {
    const scenario = this.data.scenario;
    if (!scenario) return;
    const ctx = wx.createCanvasContext('shareCanvas', this);
    const pendingItems = this.data.pendingItems.slice(0, 6);
    const hasPending = pendingItems.length > 0;

    ctx.setFillStyle('#F7F3EA');
    ctx.fillRect(0, 0, 750, 1100);

    drawRoundRect(ctx, 34, 34, 682, 386, 30, '#14785F');
    ctx.beginPath();
    ctx.arc(628, 92, 82, 0, Math.PI * 2);
    ctx.setFillStyle('rgba(255,255,255,0.08)');
    ctx.fill();
    ctx.beginPath();
    ctx.arc(86, 330, 110, 0, Math.PI * 2);
    ctx.setFillStyle('rgba(255,255,255,0.06)');
    ctx.fill();

    drawRoundRect(ctx, 76, 72, 154, 44, 22, 'rgba(255,255,255,0.16)');
    ctx.setFillStyle('#FFFFFF');
    ctx.setFontSize(25);
    ctx.fillText('青柚清单', 98, 102);
    ctx.setFillStyle('#D8EFE7');
    ctx.setFontSize(24);
    ctx.fillText('一张准备进度卡', 462, 102);

    ctx.setFillStyle('#FFFFFF');
    ctx.setFontSize(58);
    let titleBottom = drawWrappedText(ctx, scenario.name, 76, 174, 588, 68, 2);
    ctx.setFillStyle('#D8EFE7');
    ctx.setFontSize(27);
    drawWrappedText(ctx, scenario.summary, 78, Math.min(titleBottom + 22, 332), 560, 39, 2);

    drawRoundRect(ctx, 58, 390, 634, 602, 28, '#FFFDF8');
    drawRoundRect(ctx, 86, 420, 578, 166, 22, '#EEF5EF');

    ctx.setFillStyle('#14785F');
    ctx.setFontSize(78);
    ctx.fillText(this.data.percent + '%', 112, 492);
    ctx.setFillStyle('#53665F');
    ctx.setFontSize(25);
    ctx.fillText('当前完成进度', 116, 530);
    drawProgressBar(ctx, this.data.percent, 116, 548, 498, 18);

    ctx.setFillStyle('#17332D');
    ctx.setFontSize(34);
    ctx.fillText(String(this.data.doneCount), 426, 482);
    ctx.fillText(String(this.data.remainingCount), 552, 482);
    ctx.setFillStyle('#6F746F');
    ctx.setFontSize(22);
    ctx.fillText('已完成', 422, 516);
    ctx.fillText('待确认', 546, 516);
    ctx.setFillStyle('#CFC7B8');
    ctx.fillRect(506, 454, 2, 72);

    ctx.setFillStyle('#17332D');
    ctx.setFontSize(35);
    ctx.fillText(hasPending ? '待确认项目' : '全部准备完成', 88, 622);
    ctx.setFillStyle('#7B7165');
    ctx.setFontSize(24);
    ctx.fillText(hasPending ? '图片展示部分待确认项目，可复制文字留存。' : '这张清单已经全部勾选，可以放心出发。', 90, 656);

    let itemY = 680;
    if (hasPending) {
      pendingItems.forEach((item, index) => {
        itemY = drawChecklistItem(ctx, item.name, index, itemY);
      });
      if (this.data.remainingCount > pendingItems.length) {
        ctx.setFillStyle('#8A8175');
        ctx.setFontSize(23);
        ctx.fillText('另有 ' + (this.data.remainingCount - pendingItems.length) + ' 项待确认未展示', 96, 990);
      }
    } else {
      drawRoundRect(ctx, 92, 720, 566, 148, 22, '#F0F8F4');
      ctx.beginPath();
      ctx.arc(148, 794, 28, 0, Math.PI * 2);
      ctx.setFillStyle('#14785F');
      ctx.fill();
      ctx.setFillStyle('#FFFFFF');
      ctx.setFontSize(34);
      ctx.fillText('✓', 138, 806);
      ctx.setFillStyle('#17332D');
      ctx.setFontSize(31);
      ctx.fillText('准备完成', 196, 784);
      ctx.setFillStyle('#6F746F');
      ctx.setFontSize(24);
      ctx.fillText('可以放心出发或开始办理了。', 196, 824);
    }

    ctx.setFillStyle('#E8E1D6');
    ctx.fillRect(86, 1004, 578, 2);
    ctx.setFillStyle('#17332D');
    ctx.setFontSize(25);
    ctx.fillText('青柚清单', 86, 1048);
    ctx.setFillStyle('#8A8175');
    ctx.setFontSize(21);
    ctx.fillText('把要带、要办、要确认的事放进一张清单', 86, 1078);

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
