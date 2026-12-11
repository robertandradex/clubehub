#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <UniversalTelegramBot.h> // Instale via Library Manager: "Universal Telegram Bot"
#include <Wire.h> 
#include <HTTPClient.h>          // Para comunicar direto com a VPS
#include <LiquidCrystal_I2C.h>   // Dependência do visor e do JSON

const char* DEVICE_ID = "11111111-2222-3333-4444-555555555555"; 

// --- CONFIGURAÇÃO DO TELEGRAM ---
const char* BOT_TOKEN = "SEU_TOKEN_DO_BOT_AQUI";
const String CHAT_ID_AUTORIZADO = "SEU_CHAT_ID_AQUI"; // Só mensagens deste chat são aceitas

// --- CONFIGURAÇÃO DA REDE 1 (CASA) ---
const char* REDE_CASA = "NOME_DA_REDE_CASA";
const char* SENHA_CASA = "SENHA_DA_REDE_CASA";

// --- CONFIGURAÇÃO DA REDE 2 (HOTSPOT DE TESTE) ---
const char* REDE_HOTSPOT = "NOME_DO_HOTSPOT";
const char* SENHA_HOTSPOT = "SENHA_DO_HOTSPOT";

// Pinos das peças
#define PIN_RELAY 15
#define PIN_LED_GREEN 18 // Aberto
#define PIN_LED_RED 23   // Fechado

// O Visor LCD (Endereço padrão 0x27)
LiquidCrystal_I2C lcd(0x27, 16, 2);

WiFiClientSecure secured_client;
UniversalTelegramBot bot(BOT_TOKEN, secured_client);

// Variáveis de tempo para as checagens
unsigned long ultimo_check_telegram = 0;
const unsigned long INTERVALO_CHECK_TELEGRAM = 700; // Checa Telegram a cada 0.7s

unsigned long ultimo_check_vps = 0;
const unsigned long INTERVALO_CHECK_VPS = 1000;     // Checa a VPS a cada 1.0s

// --- VARIÁVEIS DA MÁQUINA DE ESTADOS (NÃO-BLOQUEANTE) ---
enum EstadoSistema { BLOQUEADO, DESTRAVADO, AGRADECIMENTO };
EstadoSistema estadoAtual = BLOQUEADO;

unsigned long tempoMudancaEstado = 0;
unsigned long tempoUltimoScroll = 0;
int indiceScroll = 0;
int repeticaoScroll = 0;
String texto_completo;

// --- TELAS DO VISOR (mensagens fixas alternando, sem rolagem) ---
const unsigned long INTERVALO_TELA = 3000; // cada tela fica 3s antes de trocar

const char* linha1_bloqueado[] = {"   EXPOSITOR    ", " ESCANEIE O QR  ", " PAGUE COM PIX  "};
const char* linha2_bloqueado[] = {"   BLOQUEADO    ", " PARA COMPRAR   ", " LIBERE NA HORA "};
const int TOTAL_TELAS_BLOQUEADO = 3;
int indiceTelaBloqueado = 0;
unsigned long tempoUltimaTelaBloqueado = 0;

const char* linha1_agradecimento[] = {"   OBRIGADO!    ", " LEMBRE-SE DE   "};
const char* linha2_agradecimento[] = {"                ", " FECHAR A PORTA "};
const int TOTAL_TELAS_AGRADECIMENTO = 2;

void setup() {
  Serial.begin(115200);
  Serial.println("\n--- INICIANDO SISTEMA ---");

  // O ESPIÃO DE REDE: Vai dedurar o motivo da desconexão
  WiFi.onEvent([](WiFiEvent_t event, WiFiEventInfo_t info) {
    if (event == ARDUINO_EVENT_WIFI_STA_DISCONNECTED) {
      Serial.print("\n[ERRO ROTEADOR] Desconectado! Motivo (Reason Code): ");
      Serial.println(info.wifi_sta_disconnected.reason);
    }
  });

  pinMode(PIN_RELAY, OUTPUT);
  pinMode(PIN_LED_GREEN, OUTPUT);
  pinMode(PIN_LED_RED, OUTPUT);

  // Inicia o Visor 
  Wire.begin(21, 22); 
  lcd.init();
  lcd.backlight();

  String texto_scroll = "LEMBRE-SE DE FECHAR A PORTA DO EXPOSITOR :)";
  texto_completo = "                " + texto_scroll + "                ";

  voltar_ao_bloqueado();

  conectar_wifi();

  secured_client.setInsecure(); // Pula validação de certificado do Telegram

  Serial.println("Sistema pronto. Escutando a VPS e o Telegram...");
}

void loop() {
  if (WiFi.status() != WL_CONNECTED) {
    conectar_wifi();
  } else {
    unsigned long agora_check = millis();

    // 1. CHECAGEM DO TELEGRAM (Comando Manual)
    if (agora_check - ultimo_check_telegram > INTERVALO_CHECK_TELEGRAM) {
      ultimo_check_telegram = agora_check;

      int numNovasMensagens = bot.getUpdates(bot.last_message_received + 1);
      while (numNovasMensagens) {
        tratar_mensagens(numNovasMensagens);
        numNovasMensagens = bot.getUpdates(bot.last_message_received + 1);
      }
    }

    // 2. CHECAGEM DA VPS (Automação do Supabase/Webhook)
    if (agora_check - ultimo_check_vps > INTERVALO_CHECK_VPS) {
      ultimo_check_vps = agora_check;
      
      HTTPClient http;
      http.begin("http://SEU_SERVIDOR/status"); 
      int httpCode = http.GET();
      
      if (httpCode == 200) {
        String payload = http.getString();
        // Verifica se o JSON retornou "abrir": true
        if (payload.indexOf("\"abrir\": true") >= 0 || payload.indexOf("\"abrir\":true") >= 0) {
          Serial.println("\n[VPS] VENDA APROVADA! Comando de abertura recebido via API!");
          executar_comando_abertura();
        }
      } else if (httpCode < 0) {
        // Apenas imprime erro se houver falha de rede para não poluir demais
        // Serial.print("[VPS] Falha na conexao HTTP. Erro: ");
        // Serial.println(http.errorToString(httpCode).c_str());
      }
      http.end();
    }
  }

  unsigned long agora = millis();

  // Processa a lógica de tempo da porta e do visor
  gerenciar_logica_porta(agora);
}

void conectar_wifi() {
  WiFi.disconnect(true);
  WiFi.mode(WIFI_STA);

  // --- TENTATIVA 1: REDE DE CASA ---
  Serial.print("\nBuscando Wi-Fi de Casa...");
  atualizar_lcd("   WIFI CASA..  ", "  CONECTANDO    ");
  
  WiFi.begin(REDE_CASA, SENHA_CASA);
  
  int tentativas_casa = 0;
  while (WiFi.status() != WL_CONNECTED && tentativas_casa < 20) { 
    delay(500); 
    Serial.print(".");
    tentativas_casa++;
  }

  if (WiFi.status() == WL_CONNECTED) {
    Serial.println("\nWi-Fi de Casa Conectado!");
    Serial.print("IP recebido: "); Serial.println(WiFi.localIP());
    Serial.print("Força do sinal (RSSI): "); Serial.print(WiFi.RSSI()); Serial.println(" dBm");
    atualizar_lcd("   WIFI CASA!   ", "  PRONTO!       ");
    return;
  }

  // --- TENTATIVA 2: HOTSPOT DE TESTE (celular) ---
  Serial.print("\nCasa falhou. Buscando Wi-Fi do Hotspot...");
  atualizar_lcd("  WIFI HOTSPOT  ", "  CONECTANDO    ");

  WiFi.disconnect(true);
  WiFi.begin(REDE_HOTSPOT, SENHA_HOTSPOT);

  int tentativas_hotspot = 0;
  while (WiFi.status() != WL_CONNECTED && tentativas_hotspot < 20) {
    delay(500);
    Serial.print(".");
    tentativas_hotspot++;
  }

  if (WiFi.status() == WL_CONNECTED) {
    Serial.println("\nWi-Fi do Hotspot Conectado!");
    Serial.print("IP recebido: "); Serial.println(WiFi.localIP());
    Serial.print("Força do sinal (RSSI): "); Serial.print(WiFi.RSSI()); Serial.println(" dBm");
    atualizar_lcd("  WIFI HOTSPOT! ", "  PRONTO!       ");
    return;
  }

  // --- NENHUMA REDE DISPONIVEL ---
  // O loop() chama conectar_wifi() de novo quando o Wi-Fi cai.
  Serial.println("\nNenhuma rede disponivel. Tentando novamente...");
  atualizar_lcd("  SEM WIFI  ", " TENTANDO... ");
}

void tratar_mensagens(int numNovasMensagens) {
  for (int i = 0; i < numNovasMensagens; i++) {
    String chat_id_recebido = bot.messages[i].chat_id;
    String texto = bot.messages[i].text;

    Serial.print("Mensagem recebida de chat_id ");
    Serial.print(chat_id_recebido);
    Serial.print(": ");
    Serial.println(texto);

    // SEGURANÇA
    if (chat_id_recebido != CHAT_ID_AUTORIZADO) {
      Serial.println("Chat não autorizado. Ignorando mensagem.");
      continue;
    }

    String texto_minusculo = texto;
    texto_minusculo.toLowerCase();

    if (texto_minusculo.indexOf("abrir") >= 0 || texto_minusculo.indexOf("open") >= 0) {
      Serial.println("[TELEGRAM] Comando manual ativado!");
      executar_comando_abertura();
    }
  }
}

void executar_comando_abertura() {
  Serial.println(">>> DESTRAVANDO PORTA DO EXPOSITOR <<<");
  
  digitalWrite(PIN_RELAY, HIGH); 
  digitalWrite(PIN_LED_RED, LOW);
  digitalWrite(PIN_LED_GREEN, HIGH);
  
  atualizar_lcd("PORTA DESTRAVADA", "  PODE ABRIR!   ");
  
  estadoAtual = DESTRAVADO;
  tempoMudancaEstado = millis(); 
}

void gerenciar_logica_porta(unsigned long agora) {
  if (estadoAtual == BLOQUEADO) {
    if (agora - tempoUltimaTelaBloqueado >= INTERVALO_TELA) {
      tempoUltimaTelaBloqueado = agora;
      indiceTelaBloqueado = (indiceTelaBloqueado + 1) % TOTAL_TELAS_BLOQUEADO;
      atualizar_lcd(linha1_bloqueado[indiceTelaBloqueado], linha2_bloqueado[indiceTelaBloqueado]);
    }
  }
  else if (estadoAtual == DESTRAVADO) {
    if (agora - tempoMudancaEstado >= 10000) {
      digitalWrite(PIN_RELAY, LOW); 
      digitalWrite(PIN_LED_GREEN, LOW);
      digitalWrite(PIN_LED_RED, HIGH);
      
      estadoAtual = AGRADECIMENTO;
      tempoMudancaEstado = agora;
      tempoUltimoScroll = agora;
      indiceScroll = 0;
      repeticaoScroll = 0;
      atualizar_lcd(linha1_agradecimento[0], linha2_agradecimento[0]);
    }
  } 
  else if (estadoAtual == AGRADECIMENTO) {
    if (agora - tempoUltimoScroll >= INTERVALO_TELA) {
      tempoUltimoScroll = agora;
      indiceScroll++;

      if (indiceScroll >= TOTAL_TELAS_AGRADECIMENTO) {
        indiceScroll = 0;
        repeticaoScroll++;
        if (repeticaoScroll >= 2) {
          voltar_ao_bloqueado();
          return;
        }
      }
      atualizar_lcd(linha1_agradecimento[indiceScroll], linha2_agradecimento[indiceScroll]);
    }
  }
}

void voltar_ao_bloqueado() {
  estadoAtual = BLOQUEADO;
  digitalWrite(PIN_RELAY, LOW);
  digitalWrite(PIN_LED_GREEN, LOW);
  digitalWrite(PIN_LED_RED, HIGH);
  
  indiceTelaBloqueado = 0;
  tempoUltimaTelaBloqueado = millis();
  atualizar_lcd(linha1_bloqueado[0], linha2_bloqueado[0]);
}

void atualizar_lcd(String linha1, String linha2) {
  lcd.clear();
  lcd.setCursor(0, 0);
  lcd.print(linha1);
  lcd.setCursor(0, 1);
  lcd.print(linha2);
}