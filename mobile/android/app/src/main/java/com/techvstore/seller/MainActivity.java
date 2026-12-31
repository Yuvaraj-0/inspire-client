package com.techvstore.seller;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(SellerBillingPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
