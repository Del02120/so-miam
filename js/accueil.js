'use strict';
// Message de bienvenue et date
function render(){
 $('hello').textContent=profile.first_name?'Bonjour '+profile.first_name:'Bonjour !';
 $('date').textContent=new Date().toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'});
}
