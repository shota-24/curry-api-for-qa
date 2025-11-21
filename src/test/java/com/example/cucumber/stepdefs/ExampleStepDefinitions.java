package com.example.cucumber.stepdefs;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;

import io.cucumber.java.Before;
import io.cucumber.java.ja.前提;
import io.cucumber.java.ja.もし;
import io.cucumber.java.ja.かつ;
import io.cucumber.java.ja.ならば;

public class ExampleStepDefinitions {

	@Value("${local.server.port:0}")
	private int port;

	@Autowired
	private TestRestTemplate restTemplate;

	private ResponseEntity<String> response;
	private String username;
	private String password;

	@Before
	public void setUp() {
		// 各シナリオ実行前の初期化処理
		username = null;
		password = null;
		response = null;
	}

	@前提("アプリケーションが起動している")
	public void アプリケーションが起動している() {
		// アプリケーションの起動確認
	}

	@もし("ユーザー名に\"test@example.com\"を入力")
	public void ユーザー名にtestexamplecomを入力() {
		username = "test@example.com";
	}

	@かつ("パスワードに\"morimori\"を入力")
	public void パスワードにmorimoriを入力() {
		password = "morimori";
	}

	@かつ("ログインボタンを押す")
	public void ログインボタンを押す() {
		HttpHeaders headers = new HttpHeaders();
		headers.setContentType(MediaType.APPLICATION_FORM_URLENCODED);

		MultiValueMap<String, String> formData = new LinkedMultiValueMap<>();
		formData.add("username", username);
		formData.add("password", password);

		HttpEntity<MultiValueMap<String, String>> request = new HttpEntity<>(formData, headers);
		String url = "http://localhost:" + port + "/login";
		response = restTemplate.exchange(url, HttpMethod.POST, request, String.class);
	}

	@ならば("ログイン成功し、商品一覧ページに遷移する")
	public void ログイン成功し商品一覧ページに遷移する() {
		// ログイン成功時はリダイレクト（302）または成功（200）が返される
		assert response.getStatusCode() == HttpStatus.FOUND || response.getStatusCode() == HttpStatus.OK;
		// リダイレクト先が商品一覧ページ（/showList）であることを確認
		if (response.getStatusCode() == HttpStatus.FOUND) {
			String location = response.getHeaders().getFirst("Location");
			assert location != null && location.contains("/showList");
		}
	}
}