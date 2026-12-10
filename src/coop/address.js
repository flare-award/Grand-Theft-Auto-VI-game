// Players can paste the displayed IP:port without a WebSocket scheme or path.
export function serverURL(value, location) {
  let input=value.trim();
  if(!input){
    if(!['http:','https:'].includes(location.protocol))throw new Error('Введите IP и порт хозяина');
    return `${location.protocol==='https:'?'wss:':'ws:'}//${location.host}/coop-ws`;
  }
  if(!/^\w+:\/\//.test(input))input='ws://'+input;
  let url;try{url=new URL(input);}catch{throw new Error('Введите адрес в формате IP:порт');}
  if(url.protocol==='http:')url.protocol='ws:';else if(url.protocol==='https:')url.protocol='wss:';
  if(!['ws:','wss:'].includes(url.protocol)||url.username||url.password||url.hash||url.search)throw new Error('Некорректный адрес сервера');
  if(location.protocol==='https:'&&url.protocol==='ws:')throw new Error('Для HTTPS-страницы нужен защищённый адрес wss://');
  if(url.pathname==='/'||url.pathname==='')url.pathname='/coop-ws';
  if(url.pathname!=='/coop-ws')throw new Error('Адрес должен заканчиваться на /coop-ws');
  return url.href;
}
