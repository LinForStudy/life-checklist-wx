const { categories, getAnyScenarioById } = require('../../data/scenarios');
const storage = require('../../utils/storage');

function makeId(prefix) {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
}

function cloneForEdit(scenario) {
  if (!scenario) {
    return {
      id: '',
      categoryId: categories[0].id,
      name: '',
      summary: '',
      groups: []
    };
  }
  return {
    id: scenario.id,
    categoryId: scenario.categoryId || categories[0].id,
    name: scenario.name || '',
    summary: scenario.summary || '',
    groups: (scenario.groups || []).map((group, groupIndex) => ({
      id: group.id || makeId('group'),
      title: group.title || `分组 ${groupIndex + 1}`,
      items: (group.items || []).map((item) => ({
        id: item.id || makeId('item'),
        name: item.name || '',
        custom: true
      }))
    }))
  };
}

Page({
  data: {
    mode: 'create',
    scenarioId: '',
    form: cloneForEdit(null),
    categories,
    categoryNames: categories.map((item) => item.name),
    selectedCategoryIndex: 0,
    activeGroupMenuIndex: -1,
    deleteConfirmVisible: false,
    pendingDeleteGroupIndex: -1,
    deleteGroupName: ''
  },

  onLoad(query) {
    const mode = query.mode || (query.id ? 'edit' : 'create');
    const scenarioId = query.id || '';
    let form = cloneForEdit(null);
    if (scenarioId) {
      const scenario = getAnyScenarioById(scenarioId);
      form = cloneForEdit(scenario);
    }
    const selectedCategoryIndex = Math.max(0, categories.findIndex((item) => item.id === form.categoryId));
    this.setData({ mode, scenarioId, form, selectedCategoryIndex });
  },

  onBack() {
    wx.navigateBack();
  },

  onMore() {
    if (!(this.data.mode === 'edit' && this.data.scenarioId)) {
      wx.showToast({ title: '保存后可管理清单', icon: 'none' });
      return;
    }
    wx.showActionSheet({
      itemList: ['删除清单'],
      itemColor: '#D94A3F',
      success: (res) => {
        if (res.tapIndex !== 0) return;
        wx.showModal({
          title: '删除清单',
          content: `确定删除“${this.data.form.name || '我的清单'}”吗？删除后无法恢复。`,
          confirmText: '确定删除',
          confirmColor: '#D94A3F',
          success: (modalRes) => {
            if (!modalRes.confirm) return;
            storage.deleteCustomScenario(this.data.scenarioId);
            wx.switchTab({ url: '/pages/mine/mine' });
          }
        });
      }
    });
  },

  onNameInput(event) {
    this.setData({ 'form.name': event.detail.value });
  },

  onSummaryInput(event) {
    this.setData({ 'form.summary': event.detail.value });
  },

  onPickCategory(event) {
    const selectedCategoryIndex = Number(event.detail.value) || 0;
    this.setData({
      selectedCategoryIndex,
      'form.categoryId': categories[selectedCategoryIndex].id
    });
  },

  onItemNameInput(event) {
    const groupIndex = Number(event.currentTarget.dataset.group);
    const itemIndex = Number(event.currentTarget.dataset.index);
    this.setData({ [`form.groups[${groupIndex}].items[${itemIndex}].name`]: event.detail.value });
  },

  onAddGroup() {
    const groups = this.data.form.groups.concat({ id: makeId('group'), title: '新分组', items: [] });
    this.setData({ 'form.groups': groups, activeGroupMenuIndex: -1 });
  },

  onToggleGroupMenu(event) {
    const index = Number(event.currentTarget.dataset.index);
    this.setData({ activeGroupMenuIndex: this.data.activeGroupMenuIndex === index ? -1 : index });
  },

  onCloseGroupMenu() {
    this.setData({ activeGroupMenuIndex: -1 });
  },

  onRenameGroup(event) {
    const index = Number(event.currentTarget.dataset.index);
    const group = this.data.form.groups[index];
    this.setData({ activeGroupMenuIndex: -1 });
    wx.showModal({
      title: '重命名分组',
      editable: true,
      placeholderText: '输入分组名称',
      content: group ? group.title : '',
      success: (res) => {
        if (!res.confirm) return;
        const nextTitle = String(res.content || '').trim();
        if (!nextTitle) {
          wx.showToast({ title: '分组名称不能为空', icon: 'none' });
          return;
        }
        this.setData({ [`form.groups[${index}].title`]: nextTitle });
      }
    });
  },

  onRequestDeleteGroup(event) {
    const index = Number(event.currentTarget.dataset.index);
    const group = this.data.form.groups[index];
    this.setData({
      activeGroupMenuIndex: -1,
      deleteConfirmVisible: true,
      pendingDeleteGroupIndex: index,
      deleteGroupName: group ? group.title : ''
    });
  },

  onCancelDeleteGroup() {
    this.setData({ deleteConfirmVisible: false, pendingDeleteGroupIndex: -1, deleteGroupName: '' });
  },

  onConfirmDeleteGroup() {
    const index = this.data.pendingDeleteGroupIndex;
    const groups = this.data.form.groups.filter((_, idx) => idx !== index);
    this.setData({
      'form.groups': groups,
      deleteConfirmVisible: false,
      pendingDeleteGroupIndex: -1,
      deleteGroupName: ''
    });
  },

  onAddItem(event) {
    const groupIndex = Number(event.currentTarget.dataset.group);
    const groups = this.data.form.groups.map((group, index) => {
      if (index !== groupIndex) return group;
      return {
        ...group,
        items: group.items.concat({ id: makeId('item'), name: '', custom: true })
      };
    });
    this.setData({ 'form.groups': groups, activeGroupMenuIndex: -1 });
  },

  onItemLongPress(event) {
    const groupIndex = Number(event.currentTarget.dataset.group);
    const itemIndex = Number(event.currentTarget.dataset.index);
    wx.showActionSheet({
      itemList: ['删除事项'],
      itemColor: '#D94A3F',
      success: (res) => {
        if (res.tapIndex !== 0) return;
        const groups = this.data.form.groups.map((group, index) => {
          if (index !== groupIndex) return group;
          return { ...group, items: group.items.filter((_, idx) => idx !== itemIndex) };
        });
        this.setData({ 'form.groups': groups });
      }
    });
  },

  validateForm() {
    const form = this.data.form;
    if (!String(form.name || '').trim()) {
      wx.showToast({ title: '请填写清单名称', icon: 'none' });
      return false;
    }
    return true;
  },

  cleanForm() {
    const form = this.data.form;
    return {
      categoryId: form.categoryId || categories[0].id,
      name: String(form.name || '').trim(),
      summary: String(form.summary || '').trim(),
      groups: form.groups.map((group, groupIndex) => ({
        id: group.id || makeId('group'),
        title: String(group.title || `分组 ${groupIndex + 1}`).trim() || `分组 ${groupIndex + 1}`,
        items: group.items
          .map((item) => ({ id: item.id || makeId('item'), name: String(item.name || '').trim(), custom: true }))
          .filter((item) => item.name)
      }))
    };
  },

  onSave() {
    if (!this.validateForm()) return;
    const payload = this.cleanForm();
    let scenario;
    if (this.data.mode === 'edit' && this.data.scenarioId) {
      scenario = storage.updateCustomScenario(this.data.scenarioId, payload);
    } else {
      scenario = storage.createCustomScenario(payload);
    }
    if (!scenario) {
      wx.showToast({ title: '只能编辑我的清单', icon: 'none' });
      return;
    }
    wx.showToast({ title: '已保存' });
    wx.redirectTo({ url: '/pages/checklist/checklist?id=' + scenario.id });
  },

  onCancel() {
    wx.navigateBack();
  }
});
