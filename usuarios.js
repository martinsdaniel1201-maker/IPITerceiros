// usuarios.js: primeiro acesso e gestão de usuários (só ADM master)
let eu={master:false},usuarios=null;

async function chamar(corpo){const{data,error}=await sb.functions.invoke('terceiros-usuarios',{body:corpo});
 if(error){let m='Não foi possível falar com o servidor.';try{m=(await error.context.json()).erro||m}catch(e){}throw new Error(m)}return data}

async function primeiroAcesso(){const{data,error}=await sb.rpc('terceiros_meu_acesso');if(error)throw error;
 if(!data||!data.ativo){await sb.auth.signOut();alert('Seu acesso está desativado. Fale com o administrador.');location.reload();await new Promise(()=>{})}
 eu=data;document.body.classList.toggle('leitura',!eu.master);if(!data.trocar_senha)return;
 const g=$('#dlg');g.oncancel=e=>e.preventDefault();
 g.innerHTML=`<h3>Crie sua senha</h3><p>Este é seu primeiro acesso. Troque a senha provisória para continuar.</p><label>Nova senha<input id="s1" type="password" autocomplete="new-password"></label><label>Repita a senha<input id="s2" type="password" autocomplete="new-password"></label><div class="w" id="se1"></div><div class="row"><button class="p" id="trocar">Salvar senha</button></div>`;
 g.showModal();
 await new Promise(fim=>{$('#trocar').onclick=async()=>{const a=$('#s1').value,av=$('#se1');
  if(a.length<8)return av.textContent='Use pelo menos 8 caracteres.';if(a!=$('#s2').value)return av.textContent='As senhas não são iguais.';
  const{error}=await sb.auth.updateUser({password:a});
  if(error)return av.textContent=error.code=='same_password'?'A nova senha precisa ser diferente da provisória.':'Não foi possível trocar: '+error.message;
  eu.trocar_senha=false;g.close();g.oncancel=null;fim()}})}

async function carregarUsuarios(){try{usuarios=(await chamar({acao:'listar'})).usuarios}catch(e){usuarios=[];msg=e.message}draw()}
function viewUsuarios(){if(!eu.master)return'<div class="card">Acesso restrito ao administrador.</div>';
 if(!usuarios){carregarUsuarios();return'<div class="card">Carregando usuários...</div>'}
 return`<div class="row">${btn('us-novo','+ Novo usuário','','p')}</div>`+usuarios.map((u,i)=>`<div class="card"><div class="r" style="border:0;padding:0"><span><b style="white-space:normal">${E(u.nome||(u.master?'Administrador':u.email))}</b><small>${E(u.email)}<br>${u.ultimo?'Último acesso em '+new Date(u.ultimo).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'}):'Nunca acessou'}</small></span><span class="selo ${u.master?'ok':!u.ativo?'erro':u.trocar_senha?'atencao':'ok'}">${u.master?'ADM master':!u.ativo?'Desativado':u.trocar_senha?'Senha provisória':'Consulta'}</span></div>${u.master?'':`<div class="row" style="margin:10px 0 0">${btn('us-editar','Editar',i)}${btn('us-senha','Nova senha',i)}${btn('us-ativo',u.ativo?'Desativar':'Ativar',i)}${btn('us-excluir','Excluir',i,'w')}</div>`}</div>`).join('')}

const provisoria=()=>'Ipi-'+Array.from(crypto.getRandomValues(new Uint8Array(8)),n=>'abcdefghjkmnpqrstuvwxyz23456789'[n%31]).join('');
function janela(titulo,campos,enviar){const g=$('#dlg');
 g.innerHTML=`<h3>${titulo}</h3>${campos.map(([k,l,v,t='text'])=>`<label>${l}<input name="${k}" type="${t}" value="${E(v)}" autocapitalize="off"></label>`).join('')}<div class="w" id="ue"></div><div class="row"><button class="p" id="uok">Salvar</button><button id="uno">Cancelar</button></div>`;
 g.showModal();$('#uno').onclick=()=>g.close();
 $('#uok').onclick=async e=>{const o={};g.querySelectorAll('input').forEach(i=>o[i.name]=i.value.trim());e.target.disabled=true;
  try{await enviar(o)}catch(x){$('#ue').textContent=x.message;e.target.disabled=false}}}
function entregar(email,senha){const g=$('#dlg'),t=`Acesso ao app Terceiros Ipiranga\n${location.origin+location.pathname}\nE-mail: ${email}\nSenha provisória: ${senha}\nVocê vai trocar a senha no primeiro acesso.`;
 g.innerHTML=`<h3>Envie o acesso</h3><p style="white-space:pre-line;overflow-wrap:anywhere">${E(t)}</p><div class="row"><button class="p" id="uc">Copiar</button><button id="uf">Fechar</button></div>`;
 if(!g.open)g.showModal();$('#uc').onclick=e=>navigator.clipboard.writeText(t).then(()=>e.target.textContent='Copiado');$('#uf').onclick=()=>g.close()}

// consulta: bloqueia ações de edição (o banco também recusa)
window.addEventListener('click',e=>{const a=e.target.closest('[data-a]')?.dataset.a;if(!eu.master&&/^(fix|undo|ok|add|ren|extra|cana|preco|reaj|safra|ve|vdel|rg-(edit|liga|auto|par|fora|arv))$/.test(a))e.stopPropagation()},true);

document.addEventListener('click',async e=>{const b=e.target.closest('[data-a]');if(!b||!b.dataset.a.startsWith('us-'))return;
 const{a,v}=b.dataset,u=usuarios?.[+v];msg='';
 if(a=='us-novo')janela('Novo usuário',[['nome','Nome',''],['email','E-mail','','email'],['senha','Senha provisória',provisoria()]],async o=>{await chamar({acao:'criar',...o});entregar(o.email.toLowerCase(),o.senha);carregarUsuarios()});
 if(a=='us-editar')janela('Editar usuário',[['nome','Nome',u.nome],['novoEmail','E-mail',u.email,'email']],async o=>{await chamar({acao:'editar',email:u.email,ativo:u.ativo,...o});$('#dlg').close();carregarUsuarios()});
 if(a=='us-senha')janela('Nova senha provisória',[['senha','Senha',provisoria()]],async o=>{await chamar({acao:'senha',email:u.email,...o});entregar(u.email,o.senha);carregarUsuarios()});
 if(a=='us-ativo'||a=='us-excluir'){if(a=='us-excluir'&&!b.dataset.sim){b.dataset.sim=1;b.textContent='Confirmar exclusão';return}
  b.disabled=true;try{await chamar(a=='us-excluir'?{acao:'excluir',email:u.email}:{acao:'editar',email:u.email,nome:u.nome,ativo:!u.ativo})}catch(x){msg=x.message}carregarUsuarios()}});
