const SHARE_TITLE = '青柚清单';
const SHARE_PATH = '/pages/index/index';

function shareAppMessage() {
  return {
    title: SHARE_TITLE,
    path: SHARE_PATH
  };
}

function shareTimeline() {
  return {
    title: SHARE_TITLE,
    query: ''
  };
}

module.exports = {
  shareAppMessage,
  shareTimeline
};
