# Firmware — Expositor eletrônico (ClubHub)

Código do ESP32 que controla a porta do expositor: mostra as mensagens no display,
consulta o servidor para saber se a venda foi aprovada e destrava a porta.

## Arquivos

- `esp32_clubhub/esp32_clubhub.ino` — sketch principal (Arduino IDE, ESP32 Core 2.0.x)

## Como funciona

1. O cliente escaneia o QR do expositor e paga com Pix no site.
2. O site/servidor confirma o pagamento (Supabase + webhook).
3. O ESP32 consulta o servidor a cada 1 segundo (`/status`) e, quando recebe
   `"abrir": true`, destrava a porta por 10 segundos.
4. O LCD mostra "Porta destravada" e depois agradece, lembrando de fechar a porta.
5. Também dá pra abrir manualmente por comando no Telegram (só do chat autorizado).

## Lista de peças

| Peça | Modelo | Função | Ligação no ESP32 |
|---|---|---|---|
| ESP32 | a confirmar (ex.: ESP32 DevKit V1 / WROOM-32) | Placa principal: Wi-Fi, consulta ao servidor e ao Telegram, controla a porta | — |
| Display LCD 16x2 com módulo I2C | endereço I2C `0x27` | Mostra as mensagens ("Expositor bloqueado", "Escaneie o QR", "Porta destravada", "Obrigado!") | SDA → GPIO 21, SCL → GPIO 22 |
| Módulo relé 1 canal | a confirmar (ex.: relé 5V) | Destrava a porta do expositor | GPIO 15 |
| LED verde | — | Indica porta aberta | GPIO 18 |
| LED vermelho | — | Indica porta fechada | GPIO 23 |
| Fechadura / trava elétrica | a confirmar (ex.: fechadura eletromagnética 12V) | Trava física da porta, acionada pelo relé | Ligada ao relé |
| Fonte de alimentação | a confirmar (ex.: 5V para o ESP32 + 12V para a trava) | Alimenta placa, display e trava | — |
| Fios jumpers / protoboard ou placa de circuito | — | Ligações | — |

## Bibliotecas (instalar pelo Library Manager)

- `UniversalTelegramBot` — comando manual de abertura pelo Telegram
- `LiquidCrystal_I2C` — display LCD

Bibliotecas nativas do ESP32 Core: `WiFi`, `WiFiClientSecure`, `Wire`, `HTTPClient`.

## Como configurar

Antes de compilar, preencha no início do `.ino` os valores marcados com `SEU_...` /
`SENHA_...` / `NOME_...`:

- `BOT_TOKEN` e `CHAT_ID_AUTORIZADO` — bot do Telegram e o chat autorizado a abrir a porta
- `REDE_CASA` / `SENHA_CASA` e `REDE_HOTSPOT` / `SENHA_HOTSPOT` — redes Wi-Fi (tenta a de casa, depois o hotspot)
- `SEU_SERVIDOR` — endereço do servidor que informa se a venda foi aprovada

Nunca suba esses dados reais para o repositório.
