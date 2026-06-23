Component({
  data: {
    selected: 0,
    color: '#6F746F',
    selectedColor: '#14785F',
    list: [
      { pagePath: '/pages/index/index', text: '首页', icon: 'home' },
      { pagePath: '/pages/scenario-library/scenario-library', text: '场景库', icon: 'stack' },
      { pagePath: '/pages/mine/mine', text: '我的', icon: 'user' }
    ]
  },

  methods: {
    switchTab(event) {
      const index = Number(event.currentTarget.dataset.index);
      const item = this.data.list[index];
      if (!item) return;
      wx.switchTab({ url: item.pagePath });
    }
  }
});
