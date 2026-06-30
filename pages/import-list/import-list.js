const { shareAppMessage, shareTimeline } = require('../../utils/share');
const storage = require('../../utils/storage');

function makeId(prefix) {
  return prefix + '-' + Date.now() + '-' + Math.floor(Math.random() * 10000);
}

function stripStatus(line) {
  const match = String(line || '').match(/^\s*(\[(x|X|√|✓| )\]|[☑✓√□☐])?\s*(.*)$/);
  return match ? String(match[3] || '').trim() : String(line || '').trim();
}

function parseItemLine(line) {
  const source = String(line || '').trim();
  if (!source) return null;
  const bracket = source.match(/^\[(x|X|√|✓| )\]\s*(.+)$/);
  if (bracket) {
    return { checked: bracket[1].trim() !== '', name: bracket[2].trim() };
  }
  const symbol = source.match(/^([☑✓√□☐])\s*(.+)$/);
  if (symbol) {
    return { checked: ['☑', '✓', '√'].indexOf(symbol[1]) >= 0, name: symbol[2].trim() };
  }
  const numbered = source.match(/^\d+[.、)]\s*(.+)$/);
  if (numbered) return { checked: false, name: stripStatus(numbered[1]) };
  return { checked: false, name: stripStatus(source) };
}

function parseChecklistText(text) {
  const lines = String(text || '').split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  let name = '导入的清单';
  const groups = [];
  let current = null;

  lines.forEach((line) => {
    const titleMatch = line.match(/^(?:青柚清单|随手清单|清单小帮手)[:：]\s*(.+)$/);
    if (titleMatch) {
      name = titleMatch[1].trim() || name;
      return;
    }
    if (/^已完成\s*\d+\s*\/\s*\d+/.test(line)) return;
    const groupMatch = line.match(/^【(.+)】$/);
    if (groupMatch) {
      current = { title: groupMatch[1].trim() || '默认分组', items: [] };
      groups.push(current);
      return;
    }
    const item = parseItemLine(line);
    if (!item || !item.name) return;
    if (!current) {
      current = { title: '默认分组', items: [] };
      groups.push(current);
    }
    current.items.push(item);
  });

  const cleanedGroups = groups
    .map((group) => ({ ...group, items: group.items.filter((item) => item.name) }))
    .filter((group) => group.items.length);
  const itemCount = cleanedGroups.reduce((sum, group) => sum + group.items.length, 0);
  const checkedCount = cleanedGroups.reduce((sum, group) => sum + group.items.filter((item) => item.checked).length, 0);
  return { name, groups: cleanedGroups, itemCount, checkedCount };
}

Page({
  onShareAppMessage() {
    return shareAppMessage();
  },

  onShareTimeline() {
    return shareTimeline();
  },

  data: {
    rawText: '',
    importMode: 'reset',
    preview: null
  },

  onLoad() {
    this.onPasteFromClipboard({ silent: true });
  },

  updatePreview(rawText) {
    const parsed = parseChecklistText(rawText);
    this.setData({
      rawText,
      preview: parsed.itemCount ? {
        name: parsed.name,
        groupCount: parsed.groups.length,
        itemCount: parsed.itemCount,
        checkedCount: parsed.checkedCount
      } : null
    });
  },

  onPasteFromClipboard(options) {
    wx.getClipboardData({
      success: (res) => {
        const text = String(res.data || '');
        if (!text.trim()) {
          if (!options || !options.silent) wx.showToast({ title: '剪贴板为空', icon: 'none' });
          return;
        }
        this.updatePreview(text);
        if (!options || !options.silent) wx.showToast({ title: '已读取剪贴板' });
      },
      fail: () => {
        if (!options || !options.silent) wx.showToast({ title: '读取失败，请手动粘贴', icon: 'none' });
      }
    });
  },

  onTextInput(event) {
    this.updatePreview(event.detail.value);
  },

  onModeChange(event) {
    this.setData({ importMode: event.detail.value || 'reset' });
  },

  onSelectMode(event) {
    const mode = event.currentTarget.dataset.mode;
    if (!mode || mode === this.data.importMode) return;
    this.setData({ importMode: mode });
  },

  onImport() {
    if (this.importing) return;
    const parsed = parseChecklistText(this.data.rawText);
    if (!parsed.itemCount) {
      wx.showToast({ title: '没有识别到清单项目', icon: 'none' });
      return;
    }
    this.importing = true;
    try {
      const scenario = storage.createCustomScenario({
        categoryId: 'travel',
        name: parsed.name,
        summary: '从文字导入',
        groups: parsed.groups.map((group, groupIndex) => ({
          id: makeId('import-group-' + groupIndex),
          title: group.title,
          items: group.items.map((item, itemIndex) => ({
            id: makeId('import-item-' + groupIndex + '-' + itemIndex),
            name: item.name,
            custom: true,
            checked: item.checked
          }))
        }))
      });
      if (this.data.importMode === 'keep') {
      const checked = {};
      scenario.groups.forEach((group, groupIndex) => {
        group.items.forEach((item, itemIndex) => {
          if (parsed.groups[groupIndex] && parsed.groups[groupIndex].items[itemIndex] && parsed.groups[groupIndex].items[itemIndex].checked) {
            checked[item.id] = true;
          }
        });
      });
      storage.saveScenarioProgress(scenario.id, { checked, customItems: [], hiddenItemIds: [] });
      }
      this.importing = false;
      wx.showToast({ title: '已导入', duration: 700 });
    const detailUrl = '/pages/checklist/checklist?id=' + scenario.id;
    setTimeout(() => {
      wx.redirectTo({
        url: detailUrl,
        fail: () => {
          this.importing = false;
          wx.navigateTo({
            url: detailUrl,
            fail: () => wx.showToast({ title: '导入成功，请到我的清单查看', icon: 'none' })
          });
        }
      });
    }, 750);
    } catch (error) {
      console.warn('导入清单失败', error);
      this.importing = false;
      wx.showToast({ title: '导入失败，请重试', icon: 'none' });
    }
  },

  onCancel() {
    wx.navigateBack();
  }
});
