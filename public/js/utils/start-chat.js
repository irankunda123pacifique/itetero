/* ==========================================================================
   Start a private chat with a member from anywhere in the app
   ========================================================================== */

export async function startChatWithMember(member) {
  if (!member?.id) return;

  const chat = (await window.App?.ensureManager?.('chat')) || window.App?.managers.chat;
  if (!chat?.startPrivateChat) return;

  const navigation = window.App?.managers.navigation;
  if (navigation && navigation.currentPage !== 'chats') {
    await navigation.navigate('chats');
  }

  await chat.startPrivateChat(member);
}
